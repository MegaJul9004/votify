-- Votify Phases 2-6: Poll Creation, Feed, Comments, Direct Messages Guards

-- ============================================================================
-- 1. CREATE POLL RPC (Atomic Poll + Options Creation)
-- ============================================================================
create or replace function public.create_poll(
  p_title text,
  p_description text,
  p_cover_image_url text,
  p_ends_at timestamptz,
  p_voter_list_public boolean,
  p_options jsonb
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
    voter_list_public
  )
  values (
    v_user_id,
    v_title,
    v_description,
    v_cover_url,
    p_ends_at,
    coalesce(p_voter_list_public, false)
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

grant execute on function public.create_poll(text, text, text, timestamptz, boolean, jsonb) to authenticated;

-- ============================================================================
-- 2. POLL FEED RPC (New, Hot, Trending)
-- ============================================================================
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
  )
  select
    ps.id,
    ps.title,
    ps.description,
    ps.cover_image_url,
    ps.ends_at,
    ps.voter_list_public,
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

-- ============================================================================
-- 3. POLL COMMENTS RPC (Public & Faction)
-- ============================================================================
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
  author_option_id uuid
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
    case when v.show_username then v.option_id else null end as author_option_id
  from public.comments c
  join public.profiles pr on pr.id = c.author_id
  left join public.votes v
    on v.poll_id = c.poll_id
   and v.user_id = c.author_id
  where c.poll_id = p_poll_id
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

-- ============================================================================
-- 4. DIRECT MESSAGES CONVERSATIONS & UPDATE GUARD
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
      dm.body,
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

create or replace function public.direct_messages_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.body is distinct from old.body
     or new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Direktnachrichten dürfen nicht nachträglich verändert werden';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_direct_messages_guard_update on public.direct_messages;
create trigger trg_direct_messages_guard_update
  before update on public.direct_messages
  for each row
  execute function public.direct_messages_guard_update();
