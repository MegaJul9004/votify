-- Votify Phase 1: Initial Database Schema, RLS, Functions, Realtime & Storage

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (
    char_length(username) between 3 and 20
    and username ~ '^[a-zA-Z0-9_]+$'
  ),
  display_name text,
  avatar_url text,
  show_name_default boolean not null default true,
  ads_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_username text;
  v_base_username text;
  v_final_username text;
  v_display_name text;
  v_avatar_url text;
begin
  v_raw_username := coalesce(new.raw_user_meta_data->>'username', '');
  -- Sanitize to allowed characters (a-zA-Z0-9_)
  v_raw_username := regexp_replace(v_raw_username, '[^a-zA-Z0-9_]', '', 'g');

  if char_length(v_raw_username) >= 3 then
    v_base_username := left(v_raw_username, 20);
  else
    v_base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  v_final_username := v_base_username;

  -- Ensure uniqueness even if OAuth or concurrent signup collides
  while exists (select 1 from public.profiles where username = v_final_username) loop
    v_final_username := left(v_base_username, 15) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
  end loop;

  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    v_final_username
  );

  v_avatar_url := coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data->>'picture'), '')
  );

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, v_final_username, v_display_name, v_avatar_url);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- 2. POLLS & POLL OPTIONS
-- ============================================================================
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 200),
  description text,
  cover_image_url text,
  ends_at timestamptz null,
  voter_list_public boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_polls_created_at on public.polls (created_at desc);

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 120),
  image_url text,
  position smallint not null check (position >= 0),
  unique (poll_id, position),
  unique (id, poll_id)
);

-- ============================================================================
-- 3. VOTES (Single row per vote for Phase 4 timeline reconstruction)
-- ============================================================================
create table if not exists public.votes (
  vote_id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  option_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  show_username boolean not null,
  foreign key (option_id, poll_id) references public.poll_options(id, poll_id) on delete cascade,
  unique (poll_id, user_id)
);

create index if not exists idx_votes_poll_created_at on public.votes (poll_id, created_at);
create index if not exists idx_votes_option_id on public.votes (option_id);

create or replace function public.votes_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ends_at timestamptz;
  v_default_show boolean;
begin
  select ends_at into v_ends_at
  from public.polls
  where id = new.poll_id;

  if not found then
    raise exception 'Voting nicht gefunden';
  end if;

  if v_ends_at is not null and v_ends_at <= now() then
    raise exception 'Dieses Voting ist bereits beendet';
  end if;

  new.created_at := now();

  if new.show_username is null then
    select show_name_default into v_default_show
    from public.profiles
    where id = new.user_id;

    new.show_username := coalesce(v_default_show, true);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_votes_before_insert on public.votes;
create trigger trg_votes_before_insert
  before insert on public.votes
  for each row
  execute function public.votes_before_insert();

-- ============================================================================
-- 4. FUTURE-PHASE TABLES (Schema only in Phase 1)
-- ============================================================================
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('public', 'faction')),
  option_id uuid null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (option_id, poll_id) references public.poll_options(id, poll_id) on delete cascade
);

create index if not exists idx_comments_poll_scope_created
  on public.comments (poll_id, scope, created_at);

create or replace function public.comments_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_voted_option uuid;
begin
  new.created_at := now();

  if new.scope = 'faction' then
    select option_id into v_voted_option
    from public.votes
    where poll_id = new.poll_id and user_id = new.author_id;

    if v_voted_option is null then
      raise exception 'Für den Fraktions-Chat musst du zuerst abstimmen';
    end if;

    new.option_id := v_voted_option;
  else
    new.option_id := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_comments_before_insert on public.comments;
create trigger trg_comments_before_insert
  before insert on public.comments
  for each row
  execute function public.comments_before_insert();

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz null,
  check (sender_id <> recipient_id)
);

create index if not exists idx_dm_conversation
  on public.direct_messages (
    least(sender_id, recipient_id),
    greatest(sender_id, recipient_id),
    created_at
  );

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references public.profiles(id) on delete set null,
  category text not null check (category in ('bug', 'feature', 'other')),
  message text not null check (char_length(trim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.votes enable row level security;
alter table public.comments enable row level security;
alter table public.direct_messages enable row level security;
alter table public.feedback enable row level security;

-- profiles
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- polls
drop policy if exists "Polls are viewable by everyone" on public.polls;
create policy "Polls are viewable by everyone"
  on public.polls for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can create polls" on public.polls;
create policy "Authenticated users can create polls"
  on public.polls for insert
  to authenticated
  with check (auth.uid() = creator_id);

drop policy if exists "Creators can delete own polls" on public.polls;
create policy "Creators can delete own polls"
  on public.polls for delete
  to authenticated
  using (auth.uid() = creator_id);

-- poll_options
drop policy if exists "Poll options are viewable by everyone" on public.poll_options;
create policy "Poll options are viewable by everyone"
  on public.poll_options for select
  to anon, authenticated
  using (true);

drop policy if exists "Creators can insert poll options" on public.poll_options;
create policy "Creators can insert poll options"
  on public.poll_options for insert
  to authenticated
  with check (
    exists (
      select 1 from public.polls p
      where p.id = poll_id and p.creator_id = auth.uid()
    )
  );

-- votes (private raw rows; aggregated / timeline / public voters via SECURITY DEFINER RPCs)
drop policy if exists "Users can view own votes" on public.votes;
create policy "Users can view own votes"
  on public.votes for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can cast own vote" on public.votes;
create policy "Users can cast own vote"
  on public.votes for insert
  to authenticated
  with check (auth.uid() = user_id);

-- comments
drop policy if exists "Public comments are viewable by everyone" on public.comments;
create policy "Public comments are viewable by everyone"
  on public.comments for select
  to anon, authenticated
  using (scope = 'public');

drop policy if exists "Faction comments viewable by same-option voters" on public.comments;
create policy "Faction comments viewable by same-option voters"
  on public.comments for select
  to authenticated
  using (
    scope = 'faction'
    and exists (
      select 1 from public.votes v
      where v.poll_id = comments.poll_id
        and v.user_id = auth.uid()
        and v.option_id = comments.option_id
    )
  );

drop policy if exists "Authenticated users can post comments" on public.comments;
create policy "Authenticated users can post comments"
  on public.comments for insert
  to authenticated
  with check (auth.uid() = author_id);

-- direct_messages
drop policy if exists "Users can view own direct messages" on public.direct_messages;
create policy "Users can view own direct messages"
  on public.direct_messages for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send direct messages" on public.direct_messages;
create policy "Users can send direct messages"
  on public.direct_messages for insert
  to authenticated
  with check (auth.uid() = sender_id);

drop policy if exists "Recipients can mark direct messages read" on public.direct_messages;
create policy "Recipients can mark direct messages read"
  on public.direct_messages for update
  to authenticated
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- feedback (insert only; no select policy)
drop policy if exists "Anyone can submit feedback" on public.feedback;
create policy "Anyone can submit feedback"
  on public.feedback for insert
  to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

-- ============================================================================
-- 6. SECURITY DEFINER FUNCTIONS (Privacy-Safe Aggregations & Phase 4 Timeline)
-- ============================================================================
create or replace function public.get_poll_results(p_poll_id uuid)
returns table (
  option_id uuid,
  vote_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    po.id as option_id,
    count(v.vote_id)::bigint as vote_count
  from public.poll_options po
  left join public.votes v
    on v.option_id = po.id and v.poll_id = po.poll_id
  where po.poll_id = p_poll_id
  group by po.id, po.position
  order by po.position asc;
$$;

create or replace function public.get_poll_vote_timeline(p_poll_id uuid)
returns table (
  option_id uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    v.option_id,
    v.created_at
  from public.votes v
  where v.poll_id = p_poll_id
  order by v.created_at asc;
$$;

create or replace function public.get_poll_voters(p_poll_id uuid)
returns table (
  option_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    v.option_id,
    pr.id as user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url
  from public.polls p
  join public.votes v on v.poll_id = p.id
  join public.profiles pr on pr.id = v.user_id
  where p.id = p_poll_id
    and p.voter_list_public = true
    and v.show_username = true
  order by v.created_at asc;
$$;

create or replace function public.get_my_vote(p_poll_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select v.option_id
  from public.votes v
  where v.poll_id = p_poll_id
    and v.user_id = auth.uid()
  limit 1;
$$;

grant execute on function public.get_poll_results(uuid) to anon, authenticated;
grant execute on function public.get_poll_vote_timeline(uuid) to anon, authenticated;
grant execute on function public.get_poll_voters(uuid) to anon, authenticated;
grant execute on function public.get_my_vote(uuid) to anon, authenticated;

-- ============================================================================
-- 7. REALTIME
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.votes;
exception when others then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comments;
exception when others then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.direct_messages;
exception when others then
  null;
end $$;

-- ============================================================================
-- 8. STORAGE BUCKETS & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('poll-images', 'poll-images', true),
  ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Public read access for poll-images and avatars" on storage.objects;
create policy "Public read access for poll-images and avatars"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('poll-images', 'avatars'));

drop policy if exists "Authenticated users can upload into own folder" on storage.objects;
create policy "Authenticated users can upload into own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('poll-images', 'avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users can update own folder files" on storage.objects;
create policy "Authenticated users can update own folder files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('poll-images', 'avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('poll-images', 'avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users can delete own folder files" on storage.objects;
create policy "Authenticated users can delete own folder files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('poll-images', 'avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
