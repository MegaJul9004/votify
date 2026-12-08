-- =============================================================================
-- Votify: Edit & Delete for Voting Comments and Poll Custom Answers
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Voting comments: edited_at & deleted_at + update guard trigger + RLS
-- ---------------------------------------------------------------------------
alter table public.comments
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

create or replace function public.comments_guard_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trimmed text;
begin
  if auth.uid() is null or auth.uid() <> old.author_id then
    raise exception 'Nur eigene Kommentare dürfen bearbeitet oder gelöscht werden.';
  end if;

  -- Prevent tampering with immutable identity/context columns
  if new.id is distinct from old.id
     or new.poll_id is distinct from old.poll_id
     or new.author_id is distinct from old.author_id
     or new.scope is distinct from old.scope
     or new.option_id is distinct from old.option_id
     or new.reply_to_id is distinct from old.reply_to_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Unveränderliche Kommentar-Felder können nicht geändert werden.';
  end if;

  if old.deleted_at is not null then
    raise exception 'Dieser Kommentar wurde bereits gelöscht.';
  end if;

  -- Soft delete
  if new.deleted_at is not null then
    new.deleted_at := now();
    new.body := '[deleted]';
    return new;
  end if;

  -- Edit comment body
  v_trimmed := trim(coalesce(new.body, ''));
  if char_length(v_trimmed) < 1 or char_length(v_trimmed) > 2000 then
    raise exception 'Der Kommentar muss zwischen 1 und 2000 Zeichen lang sein.';
  end if;

  new.body := v_trimmed;
  new.edited_at := now();
  return new;
end;
$$;

drop trigger if exists trg_comments_guard_update on public.comments;
create trigger trg_comments_guard_update
  before update on public.comments
  for each row
  execute function public.comments_guard_update();

drop policy if exists "Authors can edit or delete own comments" on public.comments;
create policy "Authors can edit or delete own comments"
  on public.comments for update
  to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

grant update on table public.comments to authenticated;

drop function if exists public.get_poll_comments(uuid, text);
create or replace function public.get_poll_comments(
  p_poll_id uuid,
  p_scope text
)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  deleted_at timestamptz,
  author_id uuid,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  author_option_id uuid,
  reply_to_id uuid,
  reply_body text,
  reply_author_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.body,
    c.created_at,
    c.edited_at,
    c.deleted_at,
    pr.id as author_id,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_url as author_avatar_url,
    case when v.show_username then v.option_id else null end as author_option_id,
    c.reply_to_id,
    case
      when rc.id is null then null
      when rc.deleted_at is not null then '🚫 Dieser Kommentar wurde gelöscht'
      else rc.body
    end as reply_body,
    coalesce(nullif(trim(rpr.display_name), ''), '@' || rpr.username) as reply_author_name
  from public.comments c
  join public.profiles pr on pr.id = c.author_id
  left join public.votes v
    on v.poll_id = c.poll_id
   and v.user_id = c.author_id
  left join public.comments rc on rc.id = c.reply_to_id
  left join public.profiles rpr on rpr.id = rc.author_id
  where c.poll_id = p_poll_id
    and (
      auth.uid() is null
      or c.author_id = auth.uid()
      or not exists (
        select 1 from public.user_blocks b
        where b.block_level = 'full'
          and (
            (b.blocker_id = auth.uid() and b.blocked_id = c.author_id)
            or (b.blocker_id = c.author_id and b.blocked_id = auth.uid())
          )
      )
    )
    and (
      (p_scope = 'public' and c.scope = 'public')
      or (
        p_scope = 'faction'
        and c.scope = 'faction'
        and auth.uid() is not null
        and c.option_id = (
          select v2.option_id
          from public.votes v2
          where v2.poll_id = p_poll_id
            and v2.user_id = auth.uid()
          limit 1
        )
      )
    )
  order by c.created_at asc
  limit 500;
$$;

grant execute on function public.get_poll_comments(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Poll custom answers: author_token_hash & edited_at + RPCs (user & guest)
-- ---------------------------------------------------------------------------
alter table public.poll_custom_answers
  add column if not exists author_token_hash text,
  add column if not exists edited_at timestamptz;

drop function if exists public.get_poll_custom_answers(uuid, text);
create or replace function public.get_poll_custom_answers(
  p_poll_id uuid,
  p_voter_token_hash text default null
)
returns table (
  id uuid,
  poll_id uuid,
  author_id uuid,
  author_label text,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  like_count bigint,
  liked_by_me boolean,
  is_mine boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id,
    a.poll_id,
    a.author_id,
    coalesce(p.display_name, p.username, a.author_label, 'Gast') as author_label,
    a.body,
    a.created_at,
    a.edited_at,
    coalesce(lc.cnt, 0) as like_count,
    exists (
      select 1
      from public.poll_custom_answer_likes l
      where l.answer_id = a.id
        and (
          (auth.uid() is not null and l.user_id = auth.uid())
          or (
            p_voter_token_hash is not null
            and l.voter_token_hash = p_voter_token_hash
          )
        )
    ) as liked_by_me,
    (
      (auth.uid() is not null and a.author_id = auth.uid())
      or (
        p_voter_token_hash is not null
        and a.author_token_hash is not null
        and a.author_token_hash = p_voter_token_hash
      )
    ) as is_mine
  from public.poll_custom_answers a
  left join public.profiles p on p.id = a.author_id
  left join (
    select answer_id, count(*)::bigint as cnt
    from public.poll_custom_answer_likes
    group by answer_id
  ) lc on lc.answer_id = a.id
  where a.poll_id = p_poll_id
    and (
      auth.uid() is null
      or a.author_id is null
      or a.author_id = auth.uid()
      or not exists (
        select 1
        from public.user_blocks ub
        where ub.block_level = 'full'
          and (
            (ub.blocker_id = auth.uid() and ub.blocked_id = a.author_id)
            or (ub.blocker_id = a.author_id and ub.blocked_id = auth.uid())
          )
      )
    )
  order by a.created_at desc;
$$;

grant execute on function public.get_poll_custom_answers(uuid, text) to anon, authenticated;

create or replace function public.update_custom_answer(
  p_answer_id uuid,
  p_body text,
  p_voter_token_hash text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.poll_custom_answers%rowtype;
  v_trimmed text;
  v_is_owner boolean;
begin
  v_trimmed := trim(coalesce(p_body, ''));
  if char_length(v_trimmed) < 1 or char_length(v_trimmed) > 500 then
    raise exception 'Deine Antwort muss zwischen 1 und 500 Zeichen lang sein.';
  end if;

  select * into v_row
  from public.poll_custom_answers
  where id = p_answer_id;

  if not found then
    raise exception 'Antwort wurde nicht gefunden.';
  end if;

  v_is_owner :=
    (auth.uid() is not null and v_row.author_id = auth.uid())
    or (
      p_voter_token_hash is not null
      and v_row.author_token_hash is not null
      and v_row.author_token_hash = p_voter_token_hash
    );

  if not v_is_owner then
    raise exception 'Du darfst nur deine eigene Antwort bearbeiten.';
  end if;

  update public.poll_custom_answers
  set body = v_trimmed,
      edited_at = now()
  where id = p_answer_id;
end;
$$;

grant execute on function public.update_custom_answer(uuid, text, text) to anon, authenticated;

create or replace function public.delete_custom_answer(
  p_answer_id uuid,
  p_voter_token_hash text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.poll_custom_answers%rowtype;
  v_can_delete boolean;
begin
  select * into v_row
  from public.poll_custom_answers
  where id = p_answer_id;

  if not found then
    raise exception 'Antwort wurde nicht gefunden.';
  end if;

  v_can_delete :=
    public.is_app_admin()
    or (auth.uid() is not null and v_row.author_id = auth.uid())
    or (
      p_voter_token_hash is not null
      and v_row.author_token_hash is not null
      and v_row.author_token_hash = p_voter_token_hash
    );

  if not v_can_delete then
    raise exception 'Du darfst nur deine eigene Antwort löschen.';
  end if;

  delete from public.poll_custom_answers
  where id = p_answer_id;
end;
$$;

grant execute on function public.delete_custom_answer(uuid, text) to anon, authenticated;
