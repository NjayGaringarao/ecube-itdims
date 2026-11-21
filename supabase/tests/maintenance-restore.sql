-- Rollback-only checks for service-only provisioning and reconstruction RPCs.
begin;

insert into auth.users(id, email, created_at, updated_at)
values (
  '11111111-1111-4111-8111-111111111111',
  'restore.verify@gmail.com',
  now(),
  now()
);

select public.provision_user(
  '11111111-1111-4111-8111-111111111111',
  '{"id":"RESTORE-USER-0001","name":"Restore User","username":"restore.verify","role":"IT","status":"ACTIVE"}'::jsonb,
  'application-restore'
);
select public.provision_user(
  '11111111-1111-4111-8111-111111111111',
  '{"id":"RESTORE-USER-0001","name":"Restore User","username":"restore.verify","role":"IT","status":"ACTIVE"}'::jsonb,
  'application-restore'
);

select public.restore_device(
  '{"id":"RESTORE-DEVICE-0001","type":"MACHINE","brand":null,"model":null,"serial_no":null,"condition":"GOOD","status":"INVENTORY"}'::jsonb
);
select public.restore_device(
  '{"id":"RESTORE-DEVICE-0001","type":"MACHINE","brand":null,"model":null,"serial_no":null,"condition":"GOOD","status":"INVENTORY"}'::jsonb
);

select public.restore_bundle(
  '{"name":"Restore verification bundle","user_ids":["RESTORE-USER-0001"],"device_ids":["RESTORE-DEVICE-0001"]}'::jsonb
);
select public.restore_bundle(
  '{"name":"Restore verification bundle","user_ids":["RESTORE-USER-0001"],"device_ids":["RESTORE-DEVICE-0001"]}'::jsonb
);

select public.restore_deployment(
  '{"room_name":"Area 1","bundle_name":"Restore verification bundle","name":"Restore verification placement","coordinate_x":100000,"coordinate_y":100000,"type":"WORKSTATION"}'::jsonb
);
select public.restore_deployment(
  '{"room_name":"Area 1","bundle_name":"Restore verification bundle","name":"Restore verification placement","coordinate_x":100000,"coordinate_y":100000,"type":"WORKSTATION"}'::jsonb
);

do $$
begin
  if not exists (
    select 1 from public.system_log
    where metadata->>'source' = 'application-restore'
      and (
        metadata->>'user_id' = 'RESTORE-USER-0001'
        or metadata->>'device_id' = 'RESTORE-DEVICE-0001'
      )
  ) then
    raise exception 'Restore audit attribution was not recorded';
  end if;

  if not (
    has_function_privilege('service_role', 'public.provision_user(uuid,jsonb,text)', 'execute')
    and has_function_privilege('service_role', 'public.restore_device(jsonb)', 'execute')
    and has_function_privilege('service_role', 'public.restore_bundle(jsonb)', 'execute')
    and has_function_privilege('service_role', 'public.restore_deployment(jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.provision_user(uuid,jsonb,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.restore_device(jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.restore_bundle(jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.restore_deployment(jsonb)', 'execute')
  ) then
    raise exception 'Restore function grants are invalid';
  end if;
end $$;

rollback;
