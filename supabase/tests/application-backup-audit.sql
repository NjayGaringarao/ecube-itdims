-- Rollback-only contract test for system-attributed backup audit events.
begin;

set local role service_role;
select public.record_application_backup(
  '{"users":2,"devices":3,"bundles":1,"deployments":1}'::jsonb,
  '{"system_logs":4,"active_device_borrows":1,"resolved_device_borrows":2,"profile_pictures":1,"file_records":5}'::jsonb
);
reset role;

do $test$
begin
  if not exists (
    select 1
    from public.system_log
    where type = 'APPLICATION_BACKED_UP'
      and title = 'Application backup created'
      and metadata->>'source' = 'application-backup'
      and metadata->'actor_id' = 'null'::jsonb
      and metadata->'actor_name' = 'null'::jsonb
      and metadata->'counts' = '{"users":2,"devices":3,"bundles":1,"deployments":1}'::jsonb
      and metadata->'omitted' = '{"system_logs":4,"active_device_borrows":1,"resolved_device_borrows":2,"profile_pictures":1,"file_records":5}'::jsonb
      and not (metadata ? 'archive_path')
  ) then
    raise exception 'Application backup event did not preserve the expected system attribution and counts';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.record_application_backup(jsonb,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'authenticated',
    'public.record_application_backup(jsonb,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'anon',
    'public.record_application_backup(jsonb,jsonb)',
    'EXECUTE'
  ) then
    raise exception 'Application backup audit permissions are broader than intended';
  end if;

  begin
    perform public.record_application_backup(
      '{"users":-1,"devices":0,"bundles":0,"deployments":0}'::jsonb,
      '{"system_logs":0,"active_device_borrows":0,"resolved_device_borrows":0,"profile_pictures":0,"file_records":0}'::jsonb
    );
    raise exception 'Invalid backup counts unexpectedly created an event';
  exception
    when invalid_parameter_value then null;
  end;
end
$test$;

rollback;
