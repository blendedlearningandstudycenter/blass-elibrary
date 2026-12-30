begin;
alter table public.library_resources add column if not exists curriculum_note text not null default 'Educator alignment not yet reviewed' check(length(curriculum_note)<=500);
alter table public.library_resources add column if not exists accessibility_note text not null default 'Check provider accessibility options' check(length(accessibility_note)<=500);
create table public.library_documents (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 240),
 rights_note text not null check(length(rights_note) between 15 and 2000),
 storage_path text not null unique check(storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'),
 owner_id uuid not null references auth.users(id),
 status text not null default 'in_review' check(status in ('in_review','approved','retired')),
 created_at timestamptz not null default now()
);
alter table public.library_documents enable row level security;
revoke all on public.library_documents from anon,authenticated;
grant select,insert,update on public.library_documents to authenticated;
create index library_documents_owner_idx on public.library_documents(owner_id);
create policy documents_librarians_select on public.library_documents for select to authenticated using (exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy documents_librarians_insert on public.library_documents for insert to authenticated with check (owner_id=(select auth.uid()) and status='in_review' and storage_path like ((select auth.uid())::text || '/%') and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy documents_librarians_update on public.library_documents for update to authenticated using (exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian')) with check (exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('library-private-pdfs','library-private-pdfs',false,3145728,array['application/pdf']) on conflict(id) do nothing;
create policy library_pdf_staff_read on storage.objects for select to authenticated using (bucket_id='library-private-pdfs' and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy library_pdf_staff_upload on storage.objects for insert to authenticated with check (bucket_id='library-private-pdfs' and (storage.foldername(name))[1]=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$' and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
create policy library_pdf_staff_cleanup on storage.objects for delete to authenticated using (bucket_id='library-private-pdfs' and (storage.foldername(name))[1]=(select auth.uid())::text and not exists(select 1 from public.library_documents d where d.storage_path=name) and exists(select 1 from public.library_memberships m where m.user_id=(select auth.uid()) and m.enabled and m.role='librarian'));
commit;