begin;
do $$
begin
 if has_schema_privilege('anon','library_pilot_private','USAGE') then raise exception 'anon schema access'; end if;
 if has_table_privilege('authenticated','library_pilot_private.enrollments','SELECT') then raise exception 'raw roster access'; end if;
 if has_function_privilege('anon','public.library_pilot_analytics()','EXECUTE') then raise exception 'anon RPC access'; end if;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',(select user_id from public.library_memberships where role='educator' and enabled limit 1),'role','authenticated','aal','aal1')::text,true);
set local role authenticated;
do $$begin if public.library_pilot_analytics()->>'status'<>'restricted' then raise exception 'AAL1 accessible'; end if; end$$;
reset role;
select set_config('request.jwt.claims',json_build_object('sub',(select user_id from public.library_memberships where role='educator' and enabled limit 1),'role','authenticated','aal','aal2')::text,true);
set local role authenticated;
do $$begin
 if public.library_pilot_analytics()->>'status'<>'pending_approval' then raise exception 'unapproved analytics accessible'; end if;
 if (select count(*) from public.library_memberships where role='educator')<>1 then raise exception 'existing educator lost membership access'; end if;
end$$;
reset role;
-- Synthetic identities exist only during rollback. No actual invitation is sent.
insert into auth.users(id,email,created_at,updated_at) values ('beef0000-0000-4000-8000-000000000001','synthetic-test-only@invalid.example',now(),now());
insert into public.library_memberships(user_id,role,enabled) values ('beef0000-0000-4000-8000-000000000001','learner',true);
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
do $$begin
 if exists(select 1 from public.library_memberships where role='learner') then raise exception 'unapproved learner accessible'; end if;
 if public.library_pilot_analytics()->>'status'<>'restricted' then raise exception 'learner analytics accessible'; end if;
end$$;
reset role;
insert into library_pilot_private.cohorts(id,label,active,enrollment_approval_ref,expires_at) values ('beef0000-0000-4000-8000-000000000002','TEST ONLY',true,'synthetic approval',now()+interval '1 day');
insert into library_pilot_private.enrollments(cohort_id,user_id,approval_ref,expires_at) values ('beef0000-0000-4000-8000-000000000002','beef0000-0000-4000-8000-000000000001','synthetic approval',now()+interval '1 hour');
set local role authenticated;
do $$begin if not exists(select 1 from public.library_memberships where role='learner') then raise exception 'approved synthetic learner denied'; end if; end$$;
reset role;
update library_pilot_private.enrollments set revoked_at=now() where user_id='beef0000-0000-4000-8000-000000000001';
set local role authenticated;
do $$begin if exists(select 1 from public.library_memberships where role='learner') then raise exception 'revoked learner accessible'; end if; end$$;
reset role;
rollback;
