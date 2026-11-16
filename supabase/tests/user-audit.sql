-- Rollback-only integration tests; no application accounts or logs are retained.
begin;
insert into auth.users(id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'audit_manager@gmail.com'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'audit_executive@gmail.com'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'audit_agent@gmail.com'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'audit_script@gmail.com'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'audit_bootstrap@gmail.com'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'audit_failure@gmail.com');
insert into auth.users(id, email, raw_app_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000006', 'audit_managed@gmail.com',
   '{"users_actor":"AUDIT-IT","users_operation":"aaaaaaaa-0000-4000-8000-100000000001"}');
insert into public."user"(id, auth_id, name, role) values
  ('AUDIT-IT', 'aaaaaaaa-0000-4000-8000-000000000001', 'Audit Manager', 'IT'),
  ('AUDIT-EXEC', 'aaaaaaaa-0000-4000-8000-000000000002', 'Audit Executive', 'EXECUTIVE'),
  ('AUDIT-AGENT', 'aaaaaaaa-0000-4000-8000-000000000003', 'Audit Agent', 'AGENT');
insert into public.file(id, bucket, path, original_name, mime_type, size_bytes, uploaded_by)
  values('aaaaaaaa-0000-4000-8000-200000000001', 'profile-pictures',
    'aaaaaaaa-0000-4000-8000-000000000003/avatar.png', 'avatar.png', 'image/png', 1, 'AUDIT-AGENT');
do $$ begin
  if not exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-IT'
    and metadata->>'source' = 'manual-sql' and metadata->'actor_id' = 'null'::jsonb) then
    raise exception 'Direct insertion attribution failed';
  end if;
end $$;

set local role service_role;
select public.create_managed_profile('AUDIT-IT', 'aaaaaaaa-0000-4000-8000-000000000006',
  '{"id":"AUDIT-MANAGED","name":"Managed User","role":"AGENT","status":"ACTIVE"}', 'aaaaaaaa-0000-4000-8000-100000000001');
select public.create_managed_profile('AUDIT-IT', 'aaaaaaaa-0000-4000-8000-000000000006',
  '{"id":"AUDIT-MANAGED","name":"Managed User","role":"AGENT","status":"ACTIVE"}', 'aaaaaaaa-0000-4000-8000-100000000001');
select public.create_script_profile('aaaaaaaa-0000-4000-8000-000000000004',
  '{"id":"AUDIT-SCRIPT","name":"Script User","username":"audit_script","role":"AGENT","status":"ACTIVE"}');
select public.create_script_profile('aaaaaaaa-0000-4000-8000-000000000004',
  '{"id":"AUDIT-SCRIPT","name":"Script User","username":"audit_script","role":"AGENT","status":"ACTIVE"}');
select public.create_bootstrap_profile('aaaaaaaa-0000-4000-8000-000000000005',
  '{"id":"AUDIT-BOOTSTRAP","name":"Bootstrap User","username":"audit_bootstrap","role":"IT"}');
select public.update_managed_profile('AUDIT-IT', 'AUDIT-IT',
  '{"name":"Audit Manager","role":"IT","status":"ACTIVE"}',
  '{"name":"Audit Manager","role":"IT","status":"INACTIVE"}', 'aaaaaaaa-0000-4000-8000-100000000002');
select public.update_managed_profile('AUDIT-EXEC', 'AUDIT-IT',
  '{"name":"Audit Manager","role":"IT","status":"INACTIVE"}',
  '{"name":"Audit Manager","role":"IT","status":"ACTIVE"}', 'aaaaaaaa-0000-4000-8000-100000000003');
select public.update_managed_profile('AUDIT-IT', 'AUDIT-IT',
  '{"name":"Audit Manager","role":"IT","status":"ACTIVE"}',
  '{"name":"Audit Manager","role":"AGENT","status":"ACTIVE"}', 'aaaaaaaa-0000-4000-8000-100000000004');
select public.log_managed_credentials('AUDIT-EXEC', 'AUDIT-MANAGED', 'aaaaaaaa-0000-4000-8000-100000000001');
select public.log_managed_credentials('AUDIT-EXEC', 'AUDIT-MANAGED', 'aaaaaaaa-0000-4000-8000-100000000001');
reset role;
do $$ begin
  if (select count(*) from public.system_log where metadata->>'user_id' = 'AUDIT-MANAGED' and type = 'USER_CREATED') <> 1 then raise exception 'Duplicate managed insert log'; end if;
  if (select count(*) from public.system_log where metadata->>'user_id' = 'AUDIT-SCRIPT') <> 1 then raise exception 'Duplicate script insert log'; end if;
  if not exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-SCRIPT' and metadata->>'source' = 'bulk-provision' and metadata->'actor_id' = 'null'::jsonb) then raise exception 'Script attribution failed'; end if;
  if not exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-BOOTSTRAP' and metadata->>'source' = 'bootstrap' and metadata->'actor_id' = 'null'::jsonb) then raise exception 'Bootstrap attribution failed'; end if;
  if (select count(*) from public.system_log where metadata->>'operation_id' = 'aaaaaaaa-0000-4000-8000-100000000002') <> 2 then raise exception 'Disable did not produce one update and one disable'; end if;
  if not exists(select 1 from public.system_log where type = 'USER_DISABLED' and metadata->>'actor_id' = 'AUDIT-IT' and metadata->>'source' = 'users-management') then raise exception 'Self-disable attribution lost'; end if;
  if not exists(select 1 from public.system_log where metadata->>'operation_id' = 'aaaaaaaa-0000-4000-8000-100000000004' and metadata->>'actor_id' = 'AUDIT-IT') then raise exception 'Self-demotion attribution lost'; end if;
  if (select count(*) from public.system_log where metadata->>'operation_id' = 'aaaaaaaa-0000-4000-8000-100000000003') <> 1 then raise exception 'Reactivation audit mismatch'; end if;
  if (select count(*) from public.system_log where metadata->>'stage' = 'credentials' and metadata->>'user_id' = 'AUDIT-MANAGED') <> 1 then raise exception 'Credential retry duplication'; end if;
  if exists(select 1 from private.user_audit_context) then raise exception 'RPC context leaked'; end if;
end $$;

-- Context from a different transaction must never be used for attribution.
insert into private.user_audit_context values(txid_current() - 1, pg_backend_pid(), 'AUDIT-EXEC', null, 'users-management');
update public."user" set name = 'Manual Agent' where id = 'AUDIT-AGENT';
do $$ begin
  if not exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-AGENT'
    and metadata#>>'{changes,name,new}' = 'Manual Agent' and metadata->>'source' = 'manual-sql'
    and metadata->'actor_id' = 'null'::jsonb) then raise exception 'Stale transaction context leaked'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000003', true);
set local role authenticated;
select set_config('app.audit.actor_id', 'AUDIT-EXEC', true);
select set_config('app.audit.source', 'bootstrap', true);
update public."user" set name = 'Self Agent', picture_file_id = 'aaaaaaaa-0000-4000-8000-200000000001' where id = 'AUDIT-AGENT';
do $$ begin
  begin
    perform private.set_user_audit_context('AUDIT-EXEC', null, 'users-management');
    raise exception 'Client could set privileged context';
  exception when insufficient_privilege then null; end;
  begin
    insert into private.user_audit_context values(txid_current(), pg_backend_pid(), 'AUDIT-EXEC', null, 'users-management');
    raise exception 'Client could write privileged context';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare count_before bigint; begin
  if not exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-AGENT'
    and metadata#>>'{changes,name,new}' = 'Self Agent' and metadata->>'source' = 'authenticated'
    and metadata->>'actor_id' = 'AUDIT-AGENT' and metadata->'changes' ? 'picture_file_id') then raise exception 'Self-profile actor/picture audit failed'; end if;
  select count(*) into count_before from public.system_log where metadata->>'user_id' = 'AUDIT-AGENT';
  update public."user" set name = name where id = 'AUDIT-AGENT';
  if (select count(*) from public.system_log where metadata->>'user_id' = 'AUDIT-AGENT') <> count_before then raise exception 'No-op generated an event'; end if;
  begin
    perform public.update_managed_profile('AUDIT-EXEC', 'AUDIT-AGENT',
      '{"name":"Self Agent","role":"AGENT","status":"ACTIVE"}',
      '{"name":"","role":"AGENT","status":"ACTIVE"}', gen_random_uuid());
    raise exception 'Invalid profile update succeeded';
  exception when check_violation then null; end;
  if exists(select 1 from private.user_audit_context where transaction_id = txid_current()) then raise exception 'Failed mutation leaked context'; end if;
  if (select count(*) from public.system_log where metadata->>'user_id' = 'AUDIT-AGENT') <> count_before then raise exception 'Failed mutation left audit events'; end if;
end $$;

-- A failed audit insert must also roll back the public profile insertion.
alter table public.system_log add constraint audit_test_failure check (metadata->>'user_id' <> 'AUDIT-FAILURE');
do $$ begin
  begin
    insert into public."user"(id, auth_id, name, role) values('AUDIT-FAILURE', 'aaaaaaaa-0000-4000-8000-000000000007', 'Failure', 'AGENT');
    raise exception 'Failed audit did not reject mutation';
  exception when check_violation then null; end;
  if exists(select 1 from public."user" where id = 'AUDIT-FAILURE') then raise exception 'Profile survived failed audit'; end if;
  if exists(select 1 from public.system_log where metadata->>'user_id' = 'AUDIT-FAILURE') then raise exception 'Failed audit event survived'; end if;
  if exists(select 1 from public.system_log where metadata->>'user_id' like 'AUDIT-%'
    and (metadata::text like '%password%' or metadata::text like '%access_token%' or metadata::text like '%refresh_token%')) then raise exception 'Audit metadata contains secrets'; end if;
end $$;
rollback;
