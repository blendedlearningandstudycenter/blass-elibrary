begin;
create table public.library_workspace_items (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('reading','research','assignment','acquisition')),
 title text not null check (char_length(btrim(title)) between 1 and 240),
 source text not null default '' check (char_length(source)<=2048),
 body text not null default '' check (char_length(body)<=6000),
 minutes integer not null default 0,
 status text not null default 'recorded',
 created_at timestamptz not null default now(),
 constraint library_workspace_kind_fields check (
 (kind in ('reading','research') and minutes between 1 and 600 and status='recorded') or
 (kind='assignment' and minutes=0 and status='draft') or
 (kind='acquisition' and minutes=0 and status in ('proposed','researching','quote_requested','review','deferred'))
 )
);
create index library_workspace_user_created_idx on public.library_workspace_items(user_id,created_at desc);
alter table public.library_workspace_items enable row level security;
revoke all on public.library_workspace_items from public,anon,authenticated;
grant select,insert,delete on public.library_workspace_items to authenticated;
grant update (status) on public.library_workspace_items to authenticated;
create policy workspace_own_select on public.library_workspace_items for select to authenticated using (
 user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and
 (kind in ('reading','research') or (kind='assignment' and m.role in ('educator','librarian')) or (kind='acquisition' and m.role='librarian'))
 ));
create policy workspace_own_insert on public.library_workspace_items for insert to authenticated with check (
 user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and
 (kind in ('reading','research') or (kind='assignment' and m.role in ('educator','librarian')) or (kind='acquisition' and m.role='librarian'))
 ));
create policy workspace_own_delete on public.library_workspace_items for delete to authenticated using (
 user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and
 (kind in ('reading','research') or (kind='assignment' and m.role in ('educator','librarian')) or (kind='acquisition' and m.role='librarian'))
 ));
create policy workspace_acquisition_status on public.library_workspace_items for update to authenticated using (
 user_id=(select auth.uid()) and kind='acquisition' and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'
 )) with check (
 user_id=(select auth.uid()) and kind='acquisition' and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'
 ));
create table public.library_workspace_goals (
 user_id uuid primary key references auth.users(id) on delete cascade,
 weekly_sessions integer not null default 3 check (weekly_sessions between 1 and 20)
);
alter table public.library_workspace_goals enable row level security;
revoke all on public.library_workspace_goals from public,anon,authenticated;
grant select,insert,update,delete on public.library_workspace_goals to authenticated;
create policy workspace_goal_owner on public.library_workspace_goals for all to authenticated using (
 user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled
 )) with check (
 user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2' and exists (
 select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled
 ));
commit;
