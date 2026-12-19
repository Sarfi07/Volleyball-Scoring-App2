create table public.matches(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), history jsonb not null, state jsonb not null, version integer not null default 0);
create table public.members(match_id uuid references public.matches(id) on delete cascade,user_id uuid references auth.users(id),role text check(role in ('scorer','graphics','viewer')),primary key(match_id,user_id));
alter table public.matches enable row level security;
alter table public.members enable row level security;
-- Public read-only overlays: anyone with a match URL can read scores. Never put secrets in match state.
create policy "public score read" on public.matches for select using (true);
create policy "own membership" on public.members for select to authenticated using (user_id=auth.uid());
revoke all on public.matches from anon,authenticated;
grant select(id,state,version) on public.matches to anon,authenticated;
grant select on public.members to authenticated;
alter publication supabase_realtime add table public.matches;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('logos','logos',true,350000,array['image/png']);
create policy "upload own logo" on storage.objects for insert to authenticated with check(bucket_id='logos' and (storage.foldername(name))[1]=auth.uid()::text);
