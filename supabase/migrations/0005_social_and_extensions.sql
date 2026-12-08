-- Votify Update-Phases 2-5: Custom Answers, Quote Replies, Friends, Group Chats, E2EE, Blocking & Web Push

-- ============================================================================
-- PHASE 2: CUSTOM ANSWERS & WHATSAPP-STYLE QUOTE REPLIES
-- ============================================================================
alter table public.polls
  add column if not exists allow_custom_answers boolean not null default false;

drop function if exists public.create_poll(text, text, text, timestamptz, boolean, jsonb);

create or replace function public.create_poll(
  p_title text,
  p_description text,
  p_cover_image_url text,
  p_ends_at timestamptz,
  p_voter_list_public boolean,
  p_options jsonb,
  p_allow_custom_answers boolean default false
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid;
  v_title text;
  v_description text;
  v_cover_url text;
  v_poll_id uuid;
  v_elem jsonb;
  v_ord bigint;
  v_label text;
  v_opt_image text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Nicht angemeldet';
  end if;

  v_title := trim(coalesce(p_title, ''));
  if char_length(v_title) < 3 or char_length(v_title) > 200 then
    raise exception 'Der Titel muss zwischen 3 und 200 Zeichen lang sein';
  end if;

  v_description := nullif(trim(coalesce(p_description, '')), '');
  v_cover_url := nullif(trim(coalesce(p_cover_image_url, '')), '');

  if p_ends_at is not null and p_ends_at <= now() + interval '1 minute' then
    raise exception 'Der Endzeitpunkt muss mindestens 1 Minute in der Zukunft liegen';
  end if;

  if p_options is null
     or jsonb_typeof(p_options) <> 'array'
     or jsonb_array_length(p_options) < 2
     or jsonb_array_length(p_options) > 10 then
    raise exception 'Es müssen zwischen 2 und 10 Antwortmöglichkeiten angegeben werden';
  end if;

  insert into public.polls (
    creator_id,
    title,
    description,
    cover_image_url,
    ends_at,
    voter_list_public,
    allow_custom_answers
  )
  values (
    v_user_id,
    v_title,
    v_description,
    v_cover_url,
    p_ends_at,
    coalesce(p_voter_list_public, false),
    coalesce(p_allow_custom_answers, false)
  )
  returning id into v_poll_id;

  for v_elem, v_ord in
    select elem, ord
    from jsonb_array_elements(p_options) with ordinality as t(elem, ord)
  loop
    v_label := trim(coalesce(v_elem->>'label', ''));
    if char_length(v_label) < 1 or char_length(v_label) > 120 then
      raise exception 'Jede Antwortoption muss zwischen 1 und 120 Zeichen lang sein';
    end if;

    v_opt_image := nullif(trim(coalesce(v_elem->>'image_url', '')), '');

    insert into public.poll_options (poll_id, label, image_url, position)
    values (v_poll_id, v_label, v_opt_image, (v_ord - 1)::smallint);
  end loop;

  return v_poll_id;
end;
$$;

grant execute on function public.create_poll(text, text, text, timestamptz, boolean, jsonb, boolean) to authenticated;

create table if not exists public.poll_custom_answers (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  author_id uuid null references public.profiles(id) on delete set null,
  author_label text not null default 'Gast' check (char_length(trim(author_label)) between 1 and 60),
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_custom_answers_poll_created
  on public.poll_custom_answers (poll_id, created_at desc);

create table if not exists public.poll_custom_answer_likes (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.poll_custom_answers(id) on delete cascade,
  user_id uuid null references public.profiles(id) on delete cascade,
  voter_token_hash text null,
  created_at timestamptz not null default now(),
  check (user_id is not null or voter_token_hash is not null)
);

create unique index if not exists idx_custom_answer_likes_user
  on public.poll_custom_answer_likes (answer_id, user_id)
  where user_id is not null;

create unique index if not exists idx_custom_answer_likes_token
  on public.poll_custom_answer_likes (answer_id, voter_token_hash)
  where voter_token_hash is not null;

alter table public.poll_custom_answers enable row level security;
alter table public.poll_custom_answer_likes enable row level security;

drop policy if exists "Custom answers are viewable by everyone" on public.poll_custom_answers;
create policy "Custom answers are viewable by everyone"
  on public.poll_custom_answers for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can post custom answers when enabled" on public.poll_custom_answers;
create policy "Anyone can post custom answers when enabled"
  on public.poll_custom_answers for insert
  to anon, authenticated
  with check (
    (author_id is null or auth.uid() = author_id)
    and exists (
      select 1 from public.polls p
      where p.id = poll_id and p.allow_custom_answers = true
    )
  );

grant select, insert on table public.poll_custom_answers to anon, authenticated;
grant select, insert, delete on table public.poll_custom_answer_likes to anon, authenticated;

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
  like_count bigint,
  liked_by_me boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ca.id,
    ca.poll_id,
    ca.author_id,
    coalesce(nullif(trim(pr.display_name), ''), pr.username, ca.author_label) as author_label,
    ca.body,
    ca.created_at,
    (
      select count(*)::bigint
      from public.poll_custom_answer_likes l
      where l.answer_id = ca.id
    ) as like_count,
    exists (
      select 1
      from public.poll_custom_answer_likes l
      where l.answer_id = ca.id
        and (
          (auth.uid() is not null and l.user_id = auth.uid())
          or (
            nullif(trim(coalesce(p_voter_token_hash, '')), '') is not null
            and l.voter_token_hash = nullif(trim(coalesce(p_voter_token_hash, '')), '')
          )
        )
    ) as liked_by_me
  from public.poll_custom_answers ca
  left join public.profiles pr on pr.id = ca.author_id
  where ca.poll_id = p_poll_id
  order by ca.created_at desc
  limit 500;
$$;

grant execute on function public.get_poll_custom_answers(uuid, text) to anon, authenticated;

create or replace function public.toggle_custom_answer_like(
  p_answer_id uuid,
  p_voter_token_hash text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_token text;
  v_deleted int := 0;
begin
  v_user_id := auth.uid();
  v_token := nullif(trim(coalesce(p_voter_token_hash, '')), '');

  if v_user_id is null and v_token is null then
    raise exception 'Fehlende Like-Signatur';
  end if;

  if not exists (select 1 from public.poll_custom_answers where id = p_answer_id) then
    raise exception 'Antwort nicht gefunden';
  end if;

  if v_user_id is not null then
    delete from public.poll_custom_answer_likes
    where answer_id = p_answer_id and user_id = v_user_id;
    get diagnostics v_deleted = row_count;
  end if;

  if v_deleted = 0 and v_token is not null then
    delete from public.poll_custom_answer_likes
    where answer_id = p_answer_id and voter_token_hash = v_token;
    get diagnostics v_deleted = row_count;
  end if;

  if v_deleted > 0 then
    return false;
  end if;

  insert into public.poll_custom_answer_likes (answer_id, user_id, voter_token_hash)
  values (p_answer_id, v_user_id, v_token);

  return true;
end;
$$;

grant execute on function public.toggle_custom_answer_like(uuid, text) to anon, authenticated;

alter table public.comments
  add column if not exists reply_to_id uuid null references public.comments(id) on delete set null;

alter table public.direct_messages
  add column if not exists reply_to_id uuid null references public.direct_messages(id) on delete set null;

-- ============================================================================
-- PHASE 3 & 4 & 5: PROFILES EXTENSIONS, FRIENDS, BLOCKS, E2EE, GROUPS, PUSH
-- ============================================================================
alter table public.profiles
  add column if not exists friend_code text unique,
  add column if not exists dm_privacy text not null default 'everyone',
  add column if not exists e2ee_public_key jsonb null,
  add column if not exists push_enabled boolean not null default false,
  add column if not exists push_chats boolean not null default true,
  add column if not exists push_replies boolean not null default true,
  add column if not exists push_trends boolean not null default false;

alter table public.profiles drop constraint if exists profiles_dm_privacy_check;
alter table public.profiles add constraint profiles_dm_privacy_check
  check (dm_privacy in ('everyone', 'friends'));

create or replace function public.generate_friend_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  loop
    v_code := 'VTF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.profiles where friend_code = v_code);
  end loop;
  return v_code;
end;
$$;

update public.profiles
set friend_code = public.generate_friend_code()
where friend_code is null;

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
  v_friend_code text;
begin
  v_raw_username := coalesce(new.raw_user_meta_data->>'username', '');
  v_raw_username := regexp_replace(v_raw_username, '[^a-zA-Z0-9_]', '', 'g');

  if char_length(v_raw_username) >= 3 then
    v_base_username := left(v_raw_username, 20);
  else
    v_base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  v_final_username := v_base_username;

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

  v_friend_code := public.generate_friend_code();

  insert into public.profiles (id, username, display_name, avatar_url, friend_code)
  values (new.id, v_final_username, v_display_name, v_avatar_url, v_friend_code);

  return new;
end;
$$;

-- Friendships
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index if not exists idx_friendships_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

drop trigger if exists trg_friendships_updated_at on public.friendships;
create trigger trg_friendships_updated_at
  before update on public.friendships
  for each row
  execute function public.set_updated_at();

alter table public.friendships enable row level security;

drop policy if exists "Users can view own friendships" on public.friendships;
create policy "Users can view own friendships"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users can send friend requests" on public.friendships;
create policy "Users can send friend requests"
  on public.friendships for insert
  to authenticated
  with check (auth.uid() = requester_id and status = 'pending');

drop policy if exists "Users can update own friendships" on public.friendships;
create policy "Users can update own friendships"
  on public.friendships for update
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users can delete own friendships" on public.friendships;
create policy "Users can delete own friendships"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

grant select, insert, update, delete on table public.friendships to authenticated;

-- Two-level Blocking
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  block_level text not null check (block_level in ('full', 'dm_only')),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;

drop policy if exists "Users can view own blocks" on public.user_blocks;
create policy "Users can view own blocks"
  on public.user_blocks for select
  to authenticated
  using (auth.uid() = blocker_id);

drop policy if exists "Users can insert own blocks" on public.user_blocks;
create policy "Users can insert own blocks"
  on public.user_blocks for insert
  to authenticated
  with check (auth.uid() = blocker_id);

drop policy if exists "Users can update own blocks" on public.user_blocks;
create policy "Users can update own blocks"
  on public.user_blocks for update
  to authenticated
  using (auth.uid() = blocker_id)
  with check (auth.uid() = blocker_id);

drop policy if exists "Users can delete own blocks" on public.user_blocks;
create policy "Users can delete own blocks"
  on public.user_blocks for delete
  to authenticated
  using (auth.uid() = blocker_id);

grant select, insert, update, delete on table public.user_blocks to authenticated;

-- E2EE columns on direct_messages & DM privacy/block guard
alter table public.direct_messages
  add column if not exists is_encrypted boolean not null default false,
  add column if not exists iv text null;

create or replace function public.direct_messages_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dm_privacy text;
  v_are_friends boolean;
begin
  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = new.sender_id and b.blocked_id = new.recipient_id)
       or (b.blocker_id = new.recipient_id and b.blocked_id = new.sender_id)
  ) then
    raise exception 'Nachricht konnte nicht gesendet werden: Kommunikation ist blockiert.';
  end if;

  select dm_privacy into v_dm_privacy
  from public.profiles
  where id = new.recipient_id;

  if v_dm_privacy = 'friends' then
    select exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = new.sender_id and f.addressee_id = new.recipient_id)
          or (f.requester_id = new.recipient_id and f.addressee_id = new.sender_id)
        )
    ) into v_are_friends;

    if not coalesce(v_are_friends, false) then
      raise exception 'Dieser Nutzer akzeptiert Direktnachrichten nur von Freunden.';
    end if;
  end if;

  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_direct_messages_before_insert on public.direct_messages;
create trigger trg_direct_messages_before_insert
  before insert on public.direct_messages
  for each row
  execute function public.direct_messages_before_insert();

-- Search users by username, display_name, or exact friend_code
create or replace function public.search_users(p_query text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  friend_code text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pr.id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pr.friend_code
  from public.profiles pr
  where auth.uid() is not null
    and pr.id <> auth.uid()
    and char_length(trim(coalesce(p_query, ''))) >= 2
    and (
      upper(pr.friend_code) = upper(trim(p_query))
      or pr.username ilike '%' || trim(p_query) || '%'
      or coalesce(pr.display_name, '') ilike '%' || trim(p_query) || '%'
    )
    and not exists (
      select 1 from public.user_blocks b
      where b.block_level = 'full'
        and (
          (b.blocker_id = auth.uid() and b.blocked_id = pr.id)
          or (b.blocker_id = pr.id and b.blocked_id = auth.uid())
        )
    )
  order by
    case when upper(pr.friend_code) = upper(trim(p_query)) then 0 else 1 end,
    pr.username asc
  limit 20;
$$;

grant execute on function public.search_users(text) to authenticated;

-- Friends who voted on a poll
create or replace function public.get_poll_friend_votes(p_poll_id uuid)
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
  from public.votes v
  join public.profiles pr on pr.id = v.user_id
  join public.friendships f
    on f.status = 'accepted'
   and (
     (f.requester_id = auth.uid() and f.addressee_id = v.user_id)
     or (f.addressee_id = auth.uid() and f.requester_id = v.user_id)
   )
  where auth.uid() is not null
    and v.poll_id = p_poll_id
    and v.show_username = true
    and not exists (
      select 1 from public.user_blocks b
      where b.block_level = 'full'
        and (
          (b.blocker_id = auth.uid() and b.blocked_id = v.user_id)
          or (b.blocker_id = v.user_id and b.blocked_id = auth.uid())
        )
    )
  order by v.created_at asc;
$$;

grant execute on function public.get_poll_friend_votes(uuid) to authenticated;

-- Update get_poll_feed to return allow_custom_answers and support p_sort = 'friends'
drop function if exists public.get_poll_feed(text, int, int);

create or replace function public.get_poll_feed(
  p_sort text default 'new',
  p_limit int default 30,
  p_offset int default 0
)
returns table (
  id uuid,
  title text,
  description text,
  cover_image_url text,
  ends_at timestamptz,
  voter_list_public boolean,
  allow_custom_answers boolean,
  created_at timestamptz,
  creator_id uuid,
  creator_username text,
  creator_display_name text,
  total_votes bigint,
  recent_votes bigint,
  comment_count bigint,
  options jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  with poll_stats as (
    select
      p.id,
      p.title,
      p.description,
      p.cover_image_url,
      p.ends_at,
      p.voter_list_public,
      p.allow_custom_answers,
      p.created_at,
      p.creator_id,
      pr.username as creator_username,
      pr.display_name as creator_display_name,
      (select count(*)::bigint from public.votes v where v.poll_id = p.id) as total_votes,
      (
        select count(*)::bigint
        from public.votes v
        where v.poll_id = p.id
          and v.created_at >= now() - interval '6 hours'
      ) as recent_votes,
      (
        select count(*)::bigint
        from public.comments c
        where c.poll_id = p.id
          and c.scope = 'public'
      ) as comment_count,
      (
        select count(*)::bigint
        from public.comments c
        where c.poll_id = p.id
          and c.created_at >= now() - interval '24 hours'
      ) as recent_comments,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', po.id,
              'label', po.label,
              'image_url', po.image_url,
              'position', po.position,
              'vote_count', (select count(*)::bigint from public.votes v where v.option_id = po.id)
            )
            order by po.position asc
          )
          from public.poll_options po
          where po.poll_id = p.id
        ),
        '[]'::jsonb
      ) as options
    from public.polls p
    join public.profiles pr on pr.id = p.creator_id
    where (
      p_sort <> 'friends'
      or (
        auth.uid() is not null
        and exists (
          select 1
          from public.votes fv
          join public.friendships fr
            on fr.status = 'accepted'
           and (
             (fr.requester_id = auth.uid() and fr.addressee_id = fv.user_id)
             or (fr.addressee_id = auth.uid() and fr.requester_id = fv.user_id)
           )
          where fv.poll_id = p.id
            and fv.show_username = true
        )
      )
    )
  )
  select
    ps.id,
    ps.title,
    ps.description,
    ps.cover_image_url,
    ps.ends_at,
    ps.voter_list_public,
    ps.allow_custom_answers,
    ps.created_at,
    ps.creator_id,
    ps.creator_username,
    ps.creator_display_name,
    ps.total_votes,
    ps.recent_votes,
    ps.comment_count,
    ps.options
  from poll_stats ps
  order by
    case when p_sort = 'hot' then ps.recent_votes + 2 * ps.recent_comments end desc nulls last,
    case when p_sort = 'trending' then
      (ps.total_votes + 2 * ps.comment_count)::numeric
      / power(greatest(extract(epoch from now() - ps.created_at) / 3600.0, 0) + 2.0, 1.5)
    end desc nulls last,
    ps.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

grant execute on function public.get_poll_feed(text, int, int) to anon, authenticated;

-- Update get_poll_comments to include reply info & filter out full-blocked authors
drop function if exists public.get_poll_comments(uuid, text);

create or replace function public.get_poll_comments(
  p_poll_id uuid,
  p_scope text
)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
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
    pr.id as author_id,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_url as author_avatar_url,
    case when v.show_username then v.option_id else null end as author_option_id,
    c.reply_to_id,
    rc.body as reply_body,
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

-- Group Chats
create table if not exists public.group_chats (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_chat_members (
  group_id uuid not null references public.group_chats(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_chats(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  reply_to_id uuid null references public.group_messages(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_group_messages_group_created
  on public.group_messages (group_id, created_at asc);

create or replace function public.is_group_member(
  p_group_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_chat_members gm
    where gm.group_id = p_group_id and gm.user_id = p_user_id
  );
$$;

alter table public.group_chats enable row level security;
alter table public.group_chat_members enable row level security;
alter table public.group_messages enable row level security;

drop policy if exists "Group members can view groups" on public.group_chats;
create policy "Group members can view groups"
  on public.group_chats for select
  to authenticated
  using (public.is_group_member(id, auth.uid()));

drop policy if exists "Users can create groups" on public.group_chats;
create policy "Users can create groups"
  on public.group_chats for insert
  to authenticated
  with check (auth.uid() = creator_id);

drop policy if exists "Group members can view membership" on public.group_chat_members;
create policy "Group members can view membership"
  on public.group_chat_members for select
  to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "Group members can view messages" on public.group_messages;
create policy "Group members can view messages"
  on public.group_messages for select
  to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "Group members can send messages" on public.group_messages;
create policy "Group members can send messages"
  on public.group_messages for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and public.is_group_member(group_id, auth.uid())
  );

grant select, insert on table public.group_chats to authenticated;
grant select, insert, delete on table public.group_chat_members to authenticated;
grant select, insert on table public.group_messages to authenticated;

create or replace function public.create_group_chat(
  p_name text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_name text;
  v_group_id uuid;
  v_member uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Nicht angemeldet';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Der Gruppenname muss zwischen 1 und 80 Zeichen lang sein.';
  end if;

  insert into public.group_chats (name, creator_id)
  values (v_name, v_user_id)
  returning id into v_group_id;

  insert into public.group_chat_members (group_id, user_id)
  values (v_group_id, v_user_id)
  on conflict do nothing;

  if p_member_ids is not null then
    foreach v_member in array p_member_ids loop
      if v_member is not null and v_member <> v_user_id then
        if not exists (
          select 1 from public.user_blocks b
          where b.block_level = 'full'
            and (
              (b.blocker_id = v_user_id and b.blocked_id = v_member)
              or (b.blocker_id = v_member and b.blocked_id = v_user_id)
            )
        ) then
          insert into public.group_chat_members (group_id, user_id)
          values (v_group_id, v_member)
          on conflict do nothing;
        end if;
      end if;
    end loop;
  end if;

  return v_group_id;
end;
$$;

grant execute on function public.create_group_chat(text, uuid[]) to authenticated;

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
      m.body,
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
    rm.body as reply_body,
    coalesce(nullif(trim(rpr.display_name), ''), '@' || rpr.username) as reply_sender_name,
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

-- Push Subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users can view own push subscriptions" on public.push_subscriptions;
create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own push subscriptions" on public.push_subscriptions;
create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own push subscriptions" on public.push_subscriptions;
create policy "Users can update own push subscriptions"
  on public.push_subscriptions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own push subscriptions" on public.push_subscriptions;
create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;

-- Realtime additions
do $$
begin
  alter publication supabase_realtime add table public.group_messages;
exception when others then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.poll_custom_answers;
exception when others then
  null;
end $$;

create or replace function public.get_push_targets(
  p_recipient_ids uuid[],
  p_category text
)
returns table (
  subscription_id uuid,
  user_id uuid,
  endpoint text,
  p256dh text,
  auth text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ps.id as subscription_id,
    ps.user_id,
    ps.endpoint,
    ps.p256dh,
    ps.auth
  from public.push_subscriptions ps
  join public.profiles pr on pr.id = ps.user_id
  where auth.uid() is not null
    and ps.user_id = any(p_recipient_ids)
    and ps.user_id <> auth.uid()
    and pr.push_enabled = true
    and (
      (p_category = 'chats' and pr.push_chats = true)
      or (p_category = 'replies' and pr.push_replies = true)
      or (p_category = 'trends' and pr.push_trends = true)
    );
$$;

grant execute on function public.get_push_targets(uuid[], text) to authenticated;
