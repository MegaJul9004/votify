-- Votify: Explicit table-level GRANTs required alongside RLS policies

grant usage on schema public to anon, authenticated;

grant select on table public.profiles to anon, authenticated;
grant update on table public.profiles to authenticated;

grant select on table public.polls to anon, authenticated;
grant insert, delete on table public.polls to authenticated;

grant select on table public.poll_options to anon, authenticated;
grant insert on table public.poll_options to authenticated;

grant select, insert on table public.votes to authenticated;

grant select on table public.comments to anon, authenticated;
grant insert on table public.comments to authenticated;

grant select, insert, update on table public.direct_messages to authenticated;

grant insert on table public.feedback to anon, authenticated;
