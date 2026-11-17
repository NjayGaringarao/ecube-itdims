-- Local rollback-only bootstrap checks; requires migrations through 923.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id, email) values
  ('fe070000-0000-4000-8000-000000000001', 'bundle-bootstrap-test@example.invalid');
insert into public."user"(id, auth_id, name, role, status) values
  ('__bundle_bootstrap_user', 'fe070000-0000-4000-8000-000000000001', 'Bootstrap test', 'AGENT', 'ACTIVE');
insert into public.device(id, type, condition, status) values
  ('__bundle_bootstrap_device', 'PSU', 'GOOD', 'INVENTORY');
set constraints all immediate;
set constraints all deferred;

set local role service_role;
do $$
declare
  input jsonb := '{"name":"__bundle_bootstrap_test","user_ids":["__bundle_bootstrap_user"],"device_ids":["__bundle_bootstrap_device"]}';
  first_result jsonb;
  repeated jsonb;
  revision timestamptz;
begin
  first_result := public.bootstrap_bundle(input);
  if first_result->>'created' <> 'true' then raise exception 'Expected new bundle'; end if;
  select updated_at into revision from public.bundle where id = (first_result->>'id')::uuid;
  repeated := public.bootstrap_bundle(input);
  if repeated->>'created' <> 'false' or repeated->>'id' <> first_result->>'id' then
    raise exception 'Rerun must skip matching bundle';
  end if;
  if exists(select 1 from public.bundle where id = (first_result->>'id')::uuid and updated_at <> revision) then
    raise exception 'Rerun changed bundle revision';
  end if;
  begin
    perform public.bootstrap_bundle(input || '{"device_ids":[]}'::jsonb);
    raise exception 'Differing bundle was accepted';
  exception when unique_violation then null;
  end;
  begin
    perform public.bootstrap_bundle(input || '{"name":"__bundle_bootstrap_conflict"}'::jsonb);
    raise exception 'Assigned device was taken';
  exception when serialization_failure then null;
  end;
  if exists(select 1 from public.bundle where name = '__bundle_bootstrap_conflict') then
    raise exception 'Failed bootstrap left a partial bundle';
  end if;
end $$;
reset role;
set constraints all immediate;

do $$
begin
  if (select count(*) from public.system_log where type = 'BUNDLE_CREATED'
    and metadata->>'bundle_id' = (select id::text from public.bundle where name = '__bundle_bootstrap_test')
    and metadata->>'source' = 'bundles-bootstrap' and metadata->>'actor_id' is null) <> 1 then
    raise exception 'Expected one system-attributed bundle creation event';
  end if;
  if not exists(select 1 from public.system_log where type = 'DEVICE_UPDATED'
    and metadata->>'device_id' = '__bundle_bootstrap_device' and metadata->>'source' = 'bundles-bootstrap') then
    raise exception 'Device assignment audit missing';
  end if;
  if has_function_privilege('authenticated', 'public.bootstrap_bundle(jsonb)', 'EXECUTE') then
    raise exception 'Bootstrap must be service-role-only';
  end if;
end $$;
rollback;
