-- Rollback-only contract test; run only on a fresh disposable local database.
begin;

do $test$
declare
  first_auth uuid := gen_random_uuid();
  second_auth uuid := gen_random_uuid();
  rooms_payload jsonb;
  users_payload jsonb;
  devices_payload jsonb;
  bundles_payload jsonb;
  deployments_payload jsonb;
  result jsonb;
  restore_log_count integer;
  failed boolean := false;
begin
  if exists (select 1 from public."user")
    or exists (select 1 from public.device)
    or exists (select 1 from public.bundle)
    or exists (select 1 from public.deployment)
    or exists (select 1 from public.system_log)
    or exists (select 1 from auth.users) then
    raise exception 'Test requires a fresh disposable database';
  end if;

  select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name)
  into rooms_payload
  from public.room;
  if rooms_payload is null then raise exception 'Room seeds are required'; end if;

  insert into auth.users(
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    first_auth, 'authenticated', 'authenticated',
    'restore.manager@gmail.com', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );
  users_payload := jsonb_build_array(jsonb_build_object(
    'id', 'restore-test-manager',
    'auth_id', first_auth,
    'name', 'Restore Test Manager',
    'username', 'restore.manager',
    'role', 'IT',
    'status', 'ACTIVE'
  ));
  devices_payload := jsonb_build_array(jsonb_build_object(
    'id', 'RESTORE_TEST_DEVICE_1',
    'type', 'MACHINE',
    'brand', null,
    'model', null,
    'serial_no', null,
    'condition', 'GOOD',
    'status', 'INVENTORY'
  ));
  bundles_payload := jsonb_build_array(jsonb_build_object(
    'name', 'Restore Test Bundle 1',
    'user_ids', jsonb_build_array('restore-test-manager'),
    'device_ids', jsonb_build_array('RESTORE_TEST_DEVICE_1')
  ));
  deployments_payload := jsonb_build_array(jsonb_build_object(
    'room_name', rooms_payload->0->>'name',
    'bundle_name', 'Restore Test Bundle 1',
    'name', 'Restore Test Station 1',
    'coordinate_x', 0,
    'coordinate_y', 0,
    'type', 'WORKSTATION'
  ));

  result := public.restore_application(
    rooms_payload, users_payload, devices_payload, bundles_payload,
    deployments_payload, repeat('a', 64)
  );
  if result->>'created' <> 'true'
    or result#>>'{counts,users}' <> '1'
    or result#>>'{counts,devices}' <> '1'
    or result#>>'{counts,bundles}' <> '1'
    or result#>>'{counts,memberships}' <> '1'
    or result#>>'{counts,device_assignments}' <> '1'
    or result#>>'{counts,deployments}' <> '1' then
    raise exception 'Restore returned unexpected counts: %', result;
  end if;
  select count(*) into restore_log_count
  from public.system_log where type = 'SYSTEM_RESTORED';
  if restore_log_count <> 1
    or (select count(*) from public.system_log) <> 1 then
    raise exception 'Restore did not produce exactly one system event';
  end if;
  if not exists (
    select 1
    from public.system_log
    where type = 'SYSTEM_RESTORED'
      and metadata->>'source' = 'application-restore'
      and metadata->>'stage' = 'system-restore'
      and metadata->>'package_fingerprint' = repeat('a', 64)
      and metadata#>>'{counts,users}' = '1'
      and metadata#>>'{counts,devices}' = '1'
      and metadata#>>'{counts,bundles}' = '1'
      and metadata#>>'{counts,deployments}' = '1'
      and not (metadata ? 'password')
      and not (metadata ? 'token')
  ) then
    raise exception 'System restore event metadata is incomplete or unsafe';
  end if;

  result := public.restore_application(
    rooms_payload, users_payload, devices_payload, bundles_payload,
    deployments_payload, repeat('a', 64)
  );
  if result->>'created' <> 'false' then
    raise exception 'Matching rerun unexpectedly created records: %', result;
  end if;
  if (select count(*) from public.system_log where type = 'SYSTEM_RESTORED') <> 1 then
    raise exception 'Matching rerun duplicated the system event';
  end if;

  insert into auth.users(
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    second_auth, 'authenticated', 'authenticated',
    'restore.agent@gmail.com', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );
  alter table public.system_log add constraint restore_test_reject_summary
    check (
      type <> 'SYSTEM_RESTORED'
      or metadata->>'package_fingerprint' <> repeat('b', 64)
    );

  users_payload := users_payload || jsonb_build_array(jsonb_build_object(
    'id', 'restore-test-agent',
    'auth_id', second_auth,
    'name', 'Restore Test Agent',
    'username', 'restore.agent',
    'role', 'AGENT',
    'status', 'ACTIVE'
  ));
  devices_payload := devices_payload || jsonb_build_array(jsonb_build_object(
    'id', 'RESTORE_TEST_DEVICE_2',
    'type', 'MOUSE',
    'brand', null,
    'model', null,
    'serial_no', null,
    'condition', 'GOOD',
    'status', 'INVENTORY'
  ));
  bundles_payload := bundles_payload || jsonb_build_array(jsonb_build_object(
    'name', 'Restore Test Bundle 2',
    'user_ids', jsonb_build_array('restore-test-agent'),
    'device_ids', jsonb_build_array('RESTORE_TEST_DEVICE_2')
  ));
  deployments_payload := deployments_payload || jsonb_build_array(jsonb_build_object(
    'room_name', rooms_payload->0->>'name',
    'bundle_name', 'Restore Test Bundle 2',
    'name', 'Restore Test Station 2',
    'coordinate_x', 2,
    'coordinate_y', 2,
    'type', 'WORKSTATION'
  ));

  begin
    perform public.restore_application(
      rooms_payload, users_payload, devices_payload, bundles_payload,
      deployments_payload, repeat('b', 64)
    );
  exception when check_violation then
    failed := true;
  end;
  if not failed then raise exception 'Injected summary failure did not occur'; end if;
  if exists (select 1 from public."user" where id = 'restore-test-agent')
    or exists (select 1 from public.device where id = 'RESTORE_TEST_DEVICE_2')
    or exists (select 1 from public.bundle where name = 'Restore Test Bundle 2')
    or (select count(*) from public.system_log) <> 1 then
    raise exception 'Failed restore left partial records or an extra event';
  end if;
end
$test$;

rollback;
