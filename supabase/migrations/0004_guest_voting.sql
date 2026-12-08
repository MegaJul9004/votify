-- Votify Update-Phase 1: Guest voting without login + Anti-double-vote without IP bans

alter table public.votes alter column user_id drop not null;

alter table public.votes add column if not exists voter_token_hash text;
alter table public.votes add column if not exists fingerprint_hash text;

alter table public.votes drop constraint if exists votes_identity_check;
alter table public.votes add constraint votes_identity_check check (
  user_id is not null
  or (voter_token_hash is not null and fingerprint_hash is not null)
);

create unique index if not exists idx_votes_poll_token
  on public.votes (poll_id, voter_token_hash)
  where voter_token_hash is not null;

create unique index if not exists idx_votes_poll_fingerprint
  on public.votes (poll_id, fingerprint_hash)
  where fingerprint_hash is not null;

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

  if new.user_id is null then
    new.show_username := false;
  elsif new.show_username is null then
    select show_name_default into v_default_show
    from public.profiles
    where id = new.user_id;

    new.show_username := coalesce(v_default_show, true);
  end if;

  return new;
end;
$$;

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
begin
  v_user_id := auth.uid();
  v_token := nullif(trim(coalesce(p_voter_token_hash, '')), '');
  v_fp := nullif(trim(coalesce(p_fingerprint_hash, '')), '');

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

create or replace function public.get_my_vote_status(
  p_poll_id uuid,
  p_voter_token_hash text default null,
  p_fingerprint_hash text default null
)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select v.option_id
  from public.votes v
  where v.poll_id = p_poll_id
    and (
      (auth.uid() is not null and v.user_id = auth.uid())
      or (
        nullif(trim(coalesce(p_voter_token_hash, '')), '') is not null
        and v.voter_token_hash = nullif(trim(coalesce(p_voter_token_hash, '')), '')
      )
      or (
        nullif(trim(coalesce(p_fingerprint_hash, '')), '') is not null
        and v.fingerprint_hash = nullif(trim(coalesce(p_fingerprint_hash, '')), '')
      )
    )
  limit 1;
$$;

grant execute on function public.get_my_vote_status(uuid, text, text) to anon, authenticated;
