-- Rollback-only contract test for category queries and audited CSV exports.
begin;

do $test$
declare
  auth_id uuid := gen_random_uuid();
  invalid_auth_id uuid := gen_random_uuid();
  actor_id text := 'system-log-filter-test-' || gen_random_uuid()::text;
  marker text := 'activity-filter-test-' || gen_random_uuid()::text;
  user_count integer;
  export_count integer;
  all_count integer;
  audit_count integer;
begin
  insert into auth.users(
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    auth_id, 'authenticated', 'authenticated',
    auth_id::text || '@system-log-test.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );
  insert into public."user"(id, auth_id, role, name, status)
  values (actor_id, auth_id, 'IT', 'System Log Filter Test', 'ACTIVE');

  perform set_config('request.jwt.claim.sub', auth_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', auth_id, 'role', 'authenticated')::text,
    true
  );

  insert into public.system_log(title, type, metadata)
  values
    (marker, 'USER_UPDATED', jsonb_build_object('marker', marker)),
    (marker, 'DEVICE_UPDATED', jsonb_build_object('marker', marker)),
    (marker, 'STICKER_BATCH_PRINTED', jsonb_build_object('marker', marker)),
    (marker, 'DEVICES_EXPORTED', jsonb_build_object('marker', marker)),
    (marker, 'BUNDLES_EXPORTED', jsonb_build_object('marker', marker)),
    (marker, 'APPLICATION_BACKED_UP', jsonb_build_object('marker', marker)),
    (marker, 'SYSTEM_RESTORED', jsonb_build_object('marker', marker));

  select count(*) into user_count
  from public.list_system_logs(
    p_query => marker,
    p_types => array['USER_CREATED', 'USER_UPDATED', 'USER_DISABLED']::public.system_log_type_enum[],
    p_sort => 'date-desc',
    p_limit => 26
  );
  select count(*) into export_count
  from public.list_system_logs(
    p_query => marker,
    p_types => array[
      'STICKER_BATCH_PRINTED',
      'SYSTEM_LOGS_EXPORTED',
      'DEVICES_EXPORTED',
      'BUNDLES_EXPORTED',
      'APPLICATION_BACKED_UP'
    ]::public.system_log_type_enum[],
    p_sort => 'date-desc',
    p_limit => 26
  );
  select count(*) into all_count
  from public.list_system_logs(
    p_query => marker,
    p_types => null,
    p_sort => 'date-desc',
    p_limit => 26
  );

  if user_count <> 1 or export_count <> 4 or all_count <> 7 then
    raise exception 'Activity-group list filters returned unexpected counts: %, %, %',
      user_count, export_count, all_count;
  end if;

  perform set_config('request.jwt.claim.sub', invalid_auth_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', invalid_auth_id, 'role', 'authenticated')::text,
    true
  );
  begin
    perform public.record_system_logs_export(
      p_category => 'exports',
      p_sort => 'date-desc',
      p_record_count => 1,
      p_search_applied => true
    );
    raise exception 'Inactive caller unexpectedly recorded an export';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.record_inventory_export(
      p_entity => 'devices',
      p_record_count => 1,
      p_search_applied => false,
      p_filters => '{"type":"all","status":"all","availability":"all"}'::jsonb
    );
    raise exception 'Inactive caller unexpectedly recorded an inventory export';
  exception
    when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', auth_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', auth_id, 'role', 'authenticated')::text,
    true
  );

  select count(*) into audit_count
  from public.system_log
  where type = 'SYSTEM_LOGS_EXPORTED'
    and metadata->>'actor_id' = actor_id
    and metadata->>'source' = 'system-logs-export';

  perform public.record_system_logs_export(
    p_category => 'exports',
    p_sort => 'date-desc',
    p_record_count => 1,
    p_search_applied => true
  );

  if (select count(*) from public.system_log
      where type = 'SYSTEM_LOGS_EXPORTED'
        and metadata->>'actor_id' = actor_id
        and metadata->>'source' = 'system-logs-export') <> audit_count + 1 then
    raise exception 'Successful export did not create exactly one audit event';
  end if;

  if exists (
    select 1 from public.system_log
    where type = 'SYSTEM_LOGS_EXPORTED'
      and metadata->>'actor_id' = actor_id
      and metadata->>'source' = 'system-logs-export'
      and (metadata ? 'query' or metadata->>'search_applied' <> 'true')
  ) then
    raise exception 'Export audit event contains search text or lost its search indicator';
  end if;

  perform public.record_inventory_export(
    p_entity => 'devices',
    p_record_count => 3,
    p_search_applied => true,
    p_filters => '{"type":"MACHINE","status":"INVENTORY","availability":"available"}'::jsonb
  );
  perform public.record_inventory_export(
    p_entity => 'bundles',
    p_record_count => 2,
    p_search_applied => false,
    p_filters => '{"deploymentFilter":"undeployed"}'::jsonb
  );

  if (select count(*) from public.system_log
      where type = 'DEVICES_EXPORTED'
        and metadata->>'actor_id' = actor_id
        and metadata->>'source' = 'devices-export'
        and metadata->>'record_count' = '3'
        and metadata->>'search_applied' = 'true'
        and metadata->'filters' = '{"type":"MACHINE","status":"INVENTORY","availability":"available"}'::jsonb
        and not (metadata ? 'query')) <> 1
    or (select count(*) from public.system_log
      where type = 'BUNDLES_EXPORTED'
        and metadata->>'actor_id' = actor_id
        and metadata->>'source' = 'bundles-export'
        and metadata->>'record_count' = '2'
        and metadata->>'search_applied' = 'false'
        and metadata->'filters' = '{"deploymentFilter":"undeployed"}'::jsonb
        and not (metadata ? 'query')) <> 1 then
    raise exception 'Device or bundle export audit metadata was not recorded correctly';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.record_system_logs_export(text,text,integer,boolean,timestamptz,timestamptz)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.record_system_logs_export(text,text,integer,boolean,timestamptz,timestamptz)',
    'EXECUTE'
  ) or has_table_privilege('authenticated', 'public.system_log', 'INSERT') then
    raise exception 'Export audit permissions are broader than intended';
  end if;
  if not has_function_privilege(
    'authenticated',
    'public.record_inventory_export(text,integer,boolean,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.record_inventory_export(text,integer,boolean,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.record_inventory_export(text,integer,boolean,jsonb)',
    'EXECUTE'
  ) then
    raise exception 'Inventory export audit permissions are broader than intended';
  end if;
end
$test$;

rollback;
