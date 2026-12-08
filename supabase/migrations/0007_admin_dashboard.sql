-- Votify: Private Admin Dashboard (first logged-in claimant owns /admin)

-- ============================================================================
-- 1. SINGLETON APP SETTINGS TABLE
-- ============================================================================
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  admin_user_id uuid null references public.profiles(id) on delete set null,
  show_credits_nav boolean not null default false,
  guest_voting_enabled boolean not null default true,
  announcement_text text null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id)
values (1)
on conflict (id) do nothing;

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row
  execute function public.set_updated_at();

alter table public.app_settings enable row level security;

drop policy if exists "Only admin can view raw app settings" on public.app_settings;
create policy "Only admin can view raw app settings"
  on public.app_settings for select
  to authenticated
  using (auth.uid() = admin_user_id);

grant select on table public.app_settings to authenticated;

-- ============================================================================
-- 2. ADMIN CHECK, PUBLIC SETTINGS & ATOMIC FIRST-USER CLAIM
-- ============================================================================
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_settings s
    where s.id = 1
      and s.admin_user_id is not null
      and s.admin_user_id = auth.uid()
  );
$$;

grant execute on function public.is_app_admin() to anon, authenticated;

create or replace function public.get_public_app_settings()
returns table (
  show_credits_nav boolean,
  guest_voting_enabled boolean,
  announcement_text text,
  is_admin boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.show_credits_nav,
    s.guest_voting_enabled,
    s.announcement_text,
    (s.admin_user_id is not null and s.admin_user_id = auth.uid()) as is_admin
  from public.app_settings s
  where s.id = 1;
$$;

grant execute on function public.get_public_app_settings() to anon, authenticated;

create or replace function public.claim_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    return false;
  end if;

  insert into public.app_settings (id)
  values (1)
  on conflict (id) do nothing;

  update public.app_settings
  set admin_user_id = v_user_id,
      updated_at = now()
  where id = 1
    and admin_user_id is null;

  if found then
    return true;
  end if;

  return exists (
    select 1
    from public.app_settings s
    where s.id = 1
      and s.admin_user_id = v_user_id
  );
end;
$$;

grant execute on function public.claim_admin() to authenticated;

-- ============================================================================
-- 3. ADMIN MANAGEMENT RPCS
-- ============================================================================
create or replace function public.admin_update_settings(
  p_show_credits_nav boolean default null,
  p_guest_voting_enabled boolean default null,
  p_announcement_text text default null,
  p_clear_announcement boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  update public.app_settings
  set
    show_credits_nav = coalesce(p_show_credits_nav, show_credits_nav),
    guest_voting_enabled = coalesce(p_guest_voting_enabled, guest_voting_enabled),
    announcement_text = case
      when p_clear_announcement then null
      when p_announcement_text is not null then nullif(trim(p_announcement_text), '')
      else announcement_text
    end,
    updated_at = now()
  where id = 1;
end;
$$;

grant execute on function public.admin_update_settings(boolean, boolean, text, boolean) to authenticated;

create or replace function public.admin_get_dashboard_stats()
returns table (
  total_users bigint,
  total_polls bigint,
  active_polls bigint,
  total_votes bigint,
  total_comments bigint,
  total_feedback bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  return query
  select
    (select count(*)::bigint from public.profiles),
    (select count(*)::bigint from public.polls),
    (select count(*)::bigint from public.polls p where p.ends_at is null or p.ends_at > now()),
    (select count(*)::bigint from public.votes),
    (select count(*)::bigint from public.comments),
    (select count(*)::bigint from public.feedback);
end;
$$;

grant execute on function public.admin_get_dashboard_stats() to authenticated;

create or replace function public.admin_list_polls(p_limit int default 100)
returns table (
  id uuid,
  title text,
  created_at timestamptz,
  ends_at timestamptz,
  creator_username text,
  creator_display_name text,
  total_votes bigint,
  comment_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  return query
  select
    p.id,
    p.title,
    p.created_at,
    p.ends_at,
    pr.username as creator_username,
    pr.display_name as creator_display_name,
    (select count(*)::bigint from public.votes v where v.poll_id = p.id) as total_votes,
    (select count(*)::bigint from public.comments c where c.poll_id = p.id) as comment_count
  from public.polls p
  join public.profiles pr on pr.id = p.creator_id
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

grant execute on function public.admin_list_polls(int) to authenticated;

create or replace function public.admin_delete_poll(p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  delete from public.polls
  where id = p_poll_id;
end;
$$;

grant execute on function public.admin_delete_poll(uuid) to authenticated;

create or replace function public.admin_end_poll_now(p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  update public.polls
  set ends_at = now()
  where id = p_poll_id;
end;
$$;

grant execute on function public.admin_end_poll_now(uuid) to authenticated;

create or replace function public.admin_list_feedback(p_limit int default 100)
returns table (
  id uuid,
  category text,
  message text,
  created_at timestamptz,
  author_username text,
  author_display_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  return query
  select
    f.id,
    f.category,
    f.message,
    f.created_at,
    pr.username as author_username,
    pr.display_name as author_display_name
  from public.feedback f
  left join public.profiles pr on pr.id = f.user_id
  order by f.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

grant execute on function public.admin_list_feedback(int) to authenticated;

create or replace function public.admin_delete_feedback(p_feedback_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Zugriff verweigert';
  end if;

  delete from public.feedback
  where id = p_feedback_id;
end;
$$;

grant execute on function public.admin_delete_feedback(uuid) to authenticated;

-- ============================================================================
-- 4. ENFORCE GUEST VOTING SETTING IN CAST_VOTE
-- ============================================================================
create or replace function public.cast_vote(
  p_poll_id uuid,
  p_option_id uuid,
  p_show_username boolean default null,
  p_voter_token_hash text default null,
  p_fingerprint_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_token text;
  v_fp text;
  v_existing uuid;
  v_guest_allowed boolean;
begin
  v_user_id := auth.uid();
  v_token := nullif(trim(coalesce(p_voter_token_hash, '')), '');
  v_fp := nullif(trim(coalesce(p_fingerprint_hash, '')), '');

  if v_user_id is null then
    select coalesce(s.guest_voting_enabled, true) into v_guest_allowed
    from public.app_settings s
    where s.id = 1;

    if not coalesce(v_guest_allowed, true) then
      raise exception 'Gast-Abstimmungen sind derzeit vom Admin deaktiviert. Bitte melde dich an.';
    end if;
  end if;

  if v_user_id is null and (v_token is null or v_fp is null) then
    raise exception 'Fehlende Abstimmungs-Signatur';
  end if;

  select v.option_id into v_existing
  from public.votes v
  where v.poll_id = p_poll_id
    and (
      (v_user_id is not null and v.user_id = v_user_id)
      or (v_token is not null and v.voter_token_hash = v_token)
      or (v_fp is not null and v.fingerprint_hash = v_fp)
    )
  limit 1;

  if v_existing is not null then
    raise exception 'Du hast bei diesem Voting bereits abgestimmt.' using errcode = '23505';
  end if;

  insert into public.votes (
    poll_id,
    option_id,
    user_id,
    show_username,
    voter_token_hash,
    fingerprint_hash
  )
  values (
    p_poll_id,
    p_option_id,
    v_user_id,
    p_show_username,
    v_token,
    v_fp
  );

  return p_option_id;
end;
$$;

grant execute on function public.cast_vote(uuid, uuid, boolean, text, text) to anon, authenticated;
