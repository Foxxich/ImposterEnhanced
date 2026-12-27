create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  role text not null default 'player' check (role in ('admin','player'))
);
create table if not exists public.words (
  id bigint generated always as identity primary key,
  word text not null check (char_length(word) between 1 and 40),
  category text not null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade
);
alter table public.profiles enable row level security;
alter table public.words enable row level security;
-- Stara polityka pozwalała graczowi zmienić własną rolę:
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Signed-in users can read profiles" on public.profiles;
create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "read words" on public.words for select to authenticated using (true);
create policy "add own words" on public.words for insert to authenticated with check (created_by = auth.uid());
create policy "delete own words" on public.words for delete to authenticated using (created_by = auth.uid());
grant select on public.profiles to authenticated;
grant select, insert, delete on public.words to authenticated;
grant all on public.profiles to service_role;

-- PO utworzeniu admin@imposter.local w Authentication > Users:
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where email = 'admin@imposter.local';
insert into public.profiles (id, username, role)
select id, 'admin', 'admin' from auth.users where email = 'admin@imposter.local'
on conflict (id) do nothing;
