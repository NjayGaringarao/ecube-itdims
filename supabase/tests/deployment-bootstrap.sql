-- Rollback-only placement bootstrap checks; requires current migrations through 924.
\set ON_ERROR_STOP on
begin;
insert into public.room(id, name) values
  ('fe080000-0000-4000-8000-000000000001', '__deployment_bootstrap_room');
insert into public.bundle(id, name) values
  ('fe080000-0000-4000-8000-000000000002', '__deployment_bootstrap_a'),
  ('fe080000-0000-4000-8000-000000000003', '__deployment_bootstrap_b');
set constraints all immediate;
set constraints all deferred;

set local role service_role;
do $$
declare
  input jsonb := '{"room_name":"__deployment_bootstrap_room","bundle_name":"__deployment_bootstrap_a","name":"__bootstrap_workspace","coordinate_x":-10,"coordinate_y":4,"type":"WORKSTATION"}';
  first_result jsonb;
  repeated jsonb;
  revision timestamptz;
begin
  first_result := public.bootstrap_deployment(input);
  if first_result->>'created' <> 'true' then raise exception 'Expected placement creation'; end if;
  select updated_at into revision from public.bundle where id = 'fe080000-0000-4000-8000-000000000002';
  repeated := public.bootstrap_deployment(input || jsonb_build_object('room_name', '__DEPLOYMENT_BOOTSTRAP_ROOM', 'bundle_name', '__DEPLOYMENT_BOOTSTRAP_A'));
  if repeated->>'created' <> 'false' or repeated->>'id' <> first_result->>'id' then
    raise exception 'Matching rerun must preserve deployment identity';
  end if;
  if exists(select 1 from public.bundle where id = 'fe080000-0000-4000-8000-000000000002' and updated_at <> revision) then
    raise exception 'Matching rerun changed bundle revision';
  end if;
  begin
    perform public.bootstrap_deployment(input || '{"coordinate_x":0}'::jsonb);
    raise exception 'An existing placement was moved';
  exception when serialization_failure then null;
  end;
  begin
    perform public.bootstrap_deployment(input || '{"bundle_name":"__deployment_bootstrap_b"}'::jsonb);
    raise exception 'Occupied cell was overwritten';
  exception when unique_violation then null;
  end;
  begin
    perform public.bootstrap_deployment(input || '{"room_name":"__missing_bootstrap_room"}'::jsonb);
    raise exception 'Unknown room was accepted';
  exception when foreign_key_violation then null;
  end;
  if exists(select 1 from public.bundle where id = 'fe080000-0000-4000-8000-000000000003' and deployment_id is not null) then
    raise exception 'Failed insertion attached another bundle';
  end if;
  if (select count(*) from public.deployment where room_id = 'fe080000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'Failed insertion left an orphan or duplicate deployment';
  end if;
end $$;
reset role;
set constraints all immediate;

do $$
begin
  if (select count(*) from public.system_log where type = 'DEPLOYMENT_CREATED'
    and metadata->>'deployment_id' = (select deployment_id::text from public.bundle where id = 'fe080000-0000-4000-8000-000000000002')
    and metadata->>'source' = 'deployment-bootstrap' and metadata->>'actor_id' is null) <> 1 then
    raise exception 'Expected one system-attributed deployment creation event';
  end if;
  if not exists(select 1 from public.system_log where type = 'BUNDLE_UPDATED'
    and metadata->>'bundle_id' = 'fe080000-0000-4000-8000-000000000002'
    and metadata->>'source' = 'deployment-bootstrap') then
    raise exception 'Bundle relationship audit missing';
  end if;
  if has_function_privilege('authenticated', 'public.bootstrap_deployment(jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.bootstrap_deployment(jsonb)', 'EXECUTE') then
    raise exception 'Bootstrap must be service-role-only';
  end if;
end $$;
rollback;
