-- Dedicated BLSC global library. Fresh schema; do not run in other projects.
begin;
create table public.library_memberships (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('learner','educator','librarian')),
 enabled boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.library_resources (
 id text primary key check(id ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
 title text not null check(length(title) between 1 and 240),
 provider text not null check(length(provider) between 1 and 180),
 category text not null check(length(category) between 1 and 100),
 level text[] not null check(cardinality(level) between 1 and 8),
 format text not null check(length(format) between 1 and 100),
 description text not null check(length(description) between 1 and 2000),
 url text not null check(url ~ '^https://[^[:space:]]+$' and length(url) <= 2048),
 language text not null default 'varies',
 rights_note text not null default 'External provider; check item-level terms and access requirements.',
 status text not null default 'draft' check(status in ('draft','published','retired')),
 created_at timestamptz not null default now()
);
create table public.library_reading_lists (
 user_id uuid not null references auth.users(id) on delete cascade,
 resource_id text not null references public.library_resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
create index library_reading_lists_resource_idx on public.library_reading_lists(resource_id);
create index library_resources_published_title_idx on public.library_resources(title) where status='published';
alter table public.library_memberships enable row level security;
alter table public.library_resources enable row level security;
alter table public.library_reading_lists enable row level security;
revoke all on public.library_memberships,public.library_resources,public.library_reading_lists from anon,authenticated;
grant select on public.library_resources to anon,authenticated;
grant select on public.library_memberships to authenticated;
grant insert,update on public.library_resources to authenticated;
grant select,insert,delete on public.library_reading_lists to authenticated;
create policy library_members_own on public.library_memberships for select to authenticated using (user_id=(select auth.uid()));
create policy library_resources_public on public.library_resources for select to anon,authenticated using (status='published');
create policy library_resources_staff_read on public.library_resources for select to authenticated using (exists (select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy library_resources_staff_insert on public.library_resources for insert to authenticated with check (exists (select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy library_resources_staff_update on public.library_resources for update to authenticated using (exists (select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian')) with check (exists (select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy library_saves_read on public.library_reading_lists for select to authenticated using (user_id=(select auth.uid()) and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled));
create policy library_saves_insert on public.library_reading_lists for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled) and exists(select 1 from public.library_resources r where r.id=resource_id and r.status='published'));
create policy library_saves_delete on public.library_reading_lists for delete to authenticated using (user_id=(select auth.uid()) and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled));
commit;