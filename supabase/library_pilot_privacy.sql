begin;
create schema library_pilot_private;
revoke all on schema library_pilot_private from public,anon,authenticated;
grant usage on schema library_pilot_private to authenticated;
create table library_pilot_private.cohorts (
 id uuid primary key default gen_random_uuid(),
 label text not null check (length(trim(label)) between 1 and 120),
 active boolean not null default false,
 enrollment_approval_ref text,
 analytics_approval_ref text,
 analytics_approved_at timestamptz,
 expires_at timestamptz not null,
 check (not active or length(trim(coalesce(enrollment_approval_ref,'')))>=5),
 check ((analytics_approval_ref is null and analytics_approved_at is null) or (length(trim(coalesce(analytics_approval_ref,'')))>=5 and analytics_approved_at is not null))
);
create table library_pilot_private.enrollments (
 cohort_id uuid not null references library_pilot_private.cohorts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 approval_ref text not null check (length(trim(approval_ref))>=5),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 analytics_consent_at timestamptz,
 analytics_consent_ref text,
 revoked_at timestamptz,
 primary key(cohort_id,user_id),
 check(expires_at>approved_at),
 check((analytics_consent_at is null and analytics_consent_ref is null) or (analytics_consent_at>=approved_at and length(trim(coalesce(analytics_consent_ref,'')))>=5))
);
create table library_pilot_private.teachers (
 cohort_id uuid not null references library_pilot_private.cohorts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 access_approval_ref text not null check(length(trim(access_approval_ref))>=5),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 primary key(cohort_id,user_id),
 check(expires_at>approved_at)
);
create index on library_pilot_private.enrollments(user_id);
create index on library_pilot_private.teachers(user_id);
alter table library_pilot_private.cohorts enable row level security;
alter table library_pilot_private.enrollments enable row level security;
alter table library_pilot_private.teachers enable row level security;
revoke all on all tables in schema library_pilot_private from public,anon,authenticated;
create function library_pilot_private.learner_allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from library_pilot_private.enrollments e join library_pilot_private.cohorts c on c.id=e.cohort_id
  where e.user_id=auth.uid() and c.active and c.expires_at>now() and e.approved_at<=now() and e.expires_at>now() and e.revoked_at is null
 );
$$;
revoke all on function library_pilot_private.learner_allowed() from public,anon,authenticated;
grant execute on function library_pilot_private.learner_allowed() to authenticated;
create policy library_approved_learner_only on public.library_memberships as restrictive for select to authenticated
using(role <> 'learner' or (select library_pilot_private.learner_allowed()));
create function library_pilot_private.analytics() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare payload jsonb;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(
  select 1 from public.library_memberships m where m.user_id=auth.uid() and m.enabled and m.role in ('educator','librarian')
 ) then return jsonb_build_object('status','restricted','cohorts','[]'::jsonb); end if;
 with authorized as (
  select c.id,c.label,c.analytics_approved_at
  from library_pilot_private.cohorts c join library_pilot_private.teachers t on t.cohort_id=c.id
  where t.user_id=auth.uid() and t.approved_at<=now() and t.expires_at>now() and t.revoked_at is null
  and c.active and c.expires_at>now() and c.analytics_approval_ref is not null and c.analytics_approved_at<=now()
 ), eligible as (
  select a.id,e.user_id,greatest(a.analytics_approved_at,e.analytics_consent_at,e.approved_at,now()-interval '30 days') as start_at
  from authorized a join library_pilot_private.enrollments e on e.cohort_id=a.id
  join public.library_memberships m on m.user_id=e.user_id and m.enabled and m.role='learner'
  where e.approved_at<=now() and e.expires_at>now() and e.revoked_at is null and e.analytics_consent_at<=now() and e.analytics_consent_ref is not null
 ), totals as (
  select a.id,a.label,count(distinct e.user_id) eligible_count,count(distinct w.user_id) contributor_count,
  count(w.id) sessions,coalesce(sum(w.minutes),0) minutes
  from authorized a left join eligible e on e.id=a.id
  left join public.library_workspace_items w on w.user_id=e.user_id and w.kind in ('reading','research') and w.created_at>=e.start_at and w.created_at<=now()
  group by a.id,a.label
 )
 select coalesce(jsonb_agg(jsonb_build_object('label',label,'status',case when eligible_count>=5 and contributor_count>=5 then 'available' else 'suppressed' end)
 || case when eligible_count>=5 and contributor_count>=5 then jsonb_build_object('sessions',sessions,'minutes',minutes) else '{}'::jsonb end order by label),'[]'::jsonb) into payload from totals;
 return jsonb_build_object('status',case when jsonb_array_length(payload)>0 then 'approved' else 'pending_approval' end,'cohorts',payload,'window_days',30);
end;
$$;
revoke all on function library_pilot_private.analytics() from public,anon,authenticated;
grant execute on function library_pilot_private.analytics() to authenticated;
create function public.library_pilot_analytics() returns jsonb language sql stable security invoker set search_path='' as $$
 select library_pilot_private.analytics();
$$;
revoke all on function public.library_pilot_analytics() from public,anon,authenticated;
grant execute on function public.library_pilot_analytics() to authenticated;
commit;
