-- Votify: WhatsApp-style edit & delete for Direct Messages and Group Messages

-- ============================================================================
-- 1. COLUMNS
-- ============================================================================
alter table public.direct_messages
  add column if not exists edited_at timestamptz null,
  add column if not exists deleted_at timestamptz null;

alter table public.group_messages
  add column if not exists edited_at timestamptz null,
  add column if not exists deleted_at timestamptz null;

-- ============================================================================
-- 2. DIRECT MESSAGES UPDATE GUARD & RLS
-- ============================================================================
create or replace function public.direct_messages_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id
     or new.created_at is distinct from old.created_at
     or new.reply_to_id is distinct from old.reply_to_id then
    raise exception 'Unveränderliche Felder dürfen nicht geändert werden.';
  end if;

  if auth.uid() = old.sender_id then
    if new.read_at is distinct from old.read_at then
      raise exception 'Lesestatus kann nur vom Empfänger geändert werden.';
    end if;

    if old.deleted_at is not null then
      raise exception 'Gelöschte Nachrichten können nicht mehr bearbeitet werden.';
    end if;

    if new.deleted_at is not null then
      new.deleted_at := now();
      new.body := '[deleted]';
      new.is_encrypted := false;
      new.iv := null;
      new.edited_at := old.edited_at;
    elsif new.body is distinct from old.body then
      new.edited_at := now();
    end if;

    return new;
  elsif auth.uid() = old.recipient_id then
    if new.body is distinct from old.body
       or new.iv is distinct from old.iv
       or new.is_encrypted is distinct from old.is_encrypted
       or new.edited_at is distinct from old.edited_at
       or new.deleted_at is distinct from old.deleted_at then
      raise exception 'Nur der Absender darf Nachrichten bearbeiten oder löschen.';
    end if;

    return new;
  else
    raise exception 'Keine Berechtigung zum Ändern dieser Nachricht.';
  end if;
end;
$$;

drop policy if exists "Senders can edit or delete own direct messages" on public.direct_messages;
create policy "Senders can edit or delete own direct messages"
  on public.direct_messages for update
  to authenticated
  using (auth.uid() = sender_id)
  with check (auth.uid() = sender_id);

-- ============================================================================
-- 3. GROUP MESSAGES UPDATE GUARD & RLS
-- ============================================================================
create or replace function public.group_messages_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.group_id is distinct from old.group_id
     or new.sender_id is distinct from old.sender_id
     or new.created_at is distinct from old.created_at
     or new.reply_to_id is distinct from old.reply_to_id then
    raise exception 'Unveränderliche Felder dürfen nicht geändert werden.';
  end if;

  if auth.uid() is distinct from old.sender_id then
    raise exception 'Keine Berechtigung zum Ändern dieser Gruppennachricht.';
  end if;

  if old.deleted_at is not null then
    raise exception 'Gelöschte Nachrichten können nicht mehr bearbeitet werden.';
  end if;

  if new.deleted_at is not null then
    new.deleted_at := now();
    new.body := '[deleted]';
    new.edited_at := old.edited_at;
  elsif new.body is distinct from old.body then
    new.edited_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_group_messages_guard_update on public.group_messages;
create trigger trg_group_messages_guard_update
  before update on public.group_messages
  for each row
  execute function public.group_messages_guard_update();

drop policy if exists "Senders can edit or delete own group messages" on public.group_messages;
create policy "Senders can edit or delete own group messages"
  on public.group_messages for update
  to authenticated
  using (
    auth.uid() = sender_id
    and public.is_group_member(group_id, auth.uid())
  )
  with check (
    auth.uid() = sender_id
    and public.is_group_member(group_id, auth.uid())
  );

grant update on table public.group_messages to authenticated;

-- ============================================================================
-- 4. UPDATED CONVERSATION & GROUP MESSAGE RPCS
-- ============================================================================
create or replace function public.get_my_conversations()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  last_body text,
  last_at timestamptz,
  last_sender_id uuid,
  unread_count bigint
)
language sql
stable
set search_path = public
as $$
  with mine as (
    select
      dm.id,
      dm.sender_id,
      dm.recipient_id,
      case
        when dm.deleted_at is not null then '🚫 Nachricht wurde gelöscht'
        when dm.is_encrypted then '🔒 Verschlüsselte Nachricht'
        else dm.body
      end as body,
      dm.created_at,
      dm.read_at,
      case
        when dm.sender_id = auth.uid() then dm.recipient_id
        else dm.sender_id
      end as other_id
    from public.direct_messages dm
    where auth.uid() is not null
      and (dm.sender_id = auth.uid() or dm.recipient_id = auth.uid())
  ),
  latest as (
    select distinct on (m.other_id)
      m.other_id,
      m.body as last_body,
      m.created_at as last_at,
      m.sender_id as last_sender_id
    from mine m
    order by m.other_id, m.created_at desc
  ),
  unread as (
    select
      m.sender_id as other_id,
      count(*)::bigint as unread_count
    from mine m
    where m.recipient_id = auth.uid()
      and m.read_at is null
    group by m.sender_id
  )
  select
    pr.id as user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    l.last_body,
    l.last_at,
    l.last_sender_id,
    coalesce(u.unread_count, 0)::bigint as unread_count
  from latest l
  join public.profiles pr on pr.id = l.other_id
  left join unread u on u.other_id = l.other_id
  order by l.last_at desc;
$$;

grant execute on function public.get_my_conversations() to authenticated;

create or replace function public.get_my_group_chats()
returns table (
  group_id uuid,
  name text,
  member_count bigint,
  last_body text,
  last_at timestamptz,
  last_sender_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    gc.id as group_id,
    gc.name,
    (
      select count(*)::bigint
      from public.group_chat_members gm2
      where gm2.group_id = gc.id
    ) as member_count,
    lm.body as last_body,
    coalesce(lm.created_at, gc.created_at) as last_at,
    lm.sender_name as last_sender_name
  from public.group_chats gc
  join public.group_chat_members gm
    on gm.group_id = gc.id and gm.user_id = auth.uid()
  left join lateral (
    select
      case
        when m.deleted_at is not null then '🚫 Nachricht wurde gelöscht'
        else m.body
      end as body,
      m.created_at,
      coalesce(nullif(trim(pr.display_name), ''), '@' || pr.username) as sender_name
    from public.group_messages m
    join public.profiles pr on pr.id = m.sender_id
    where m.group_id = gc.id
    order by m.created_at desc
    limit 1
  ) lm on true
  order by coalesce(lm.created_at, gc.created_at) desc;
$$;

grant execute on function public.get_my_group_chats() to authenticated;

drop function if exists public.get_group_messages(uuid);

create or replace function public.get_group_messages(p_group_id uuid)
returns table (
  id uuid,
  group_id uuid,
  sender_id uuid,
  sender_username text,
  sender_display_name text,
  body text,
  reply_to_id uuid,
  reply_body text,
  reply_sender_name text,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    m.id,
    m.group_id,
    m.sender_id,
    pr.username as sender_username,
    pr.display_name as sender_display_name,
    m.body,
    m.reply_to_id,
    case
      when rm.deleted_at is not null then '🚫 Diese Nachricht wurde gelöscht'
      else rm.body
    end as reply_body,
    coalesce(nullif(trim(rpr.display_name), ''), '@' || rpr.username) as reply_sender_name,
    m.edited_at,
    m.deleted_at,
    m.created_at
  from public.group_messages m
  join public.profiles pr on pr.id = m.sender_id
  left join public.group_messages rm on rm.id = m.reply_to_id
  left join public.profiles rpr on rpr.id = rm.sender_id
  where m.group_id = p_group_id
    and auth.uid() is not null
    and public.is_group_member(p_group_id, auth.uid())
    and not exists (
      select 1 from public.user_blocks b
      where b.block_level = 'full'
        and (
          (b.blocker_id = auth.uid() and b.blocked_id = m.sender_id)
          or (b.blocker_id = m.sender_id and b.blocked_id = auth.uid())
        )
    )
  order by m.created_at asc
  limit 500;
$$;

grant execute on function public.get_group_messages(uuid) to authenticated;
