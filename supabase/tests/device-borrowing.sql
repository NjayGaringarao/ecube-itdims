-- Verify borrowing, availability, membership projections, and retained history with rollback-only fixtures.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check_result(ok boolean, message text) returns void
language plpgsql as $$
begin
  if ok is distinct from true then
    raise exception 'FAILED: %', message;
  end if;
end $$;

insert into auth.users(id, email) values
  ('bf100000-0000-4000-8000-000000000001', 'borrow-it@example.invalid'),
  ('bf100000-0000-4000-8000-000000000002', 'borrow-agent@example.invalid'),
  ('bf100000-0000-4000-8000-000000000003', 'borrow-tl@example.invalid'),
  ('bf100000-0000-4000-8000-000000000004', 'borrow-inactive@example.invalid'),
  ('bf100000-0000-4000-8000-000000000005', 'borrow-executive@example.invalid');
insert into public."user"(id, auth_id, name, role, status) values
  ('__borrow_it', 'bf100000-0000-4000-8000-000000000001', 'Borrow IT', 'IT', 'ACTIVE'),
  ('__borrow_agent', 'bf100000-0000-4000-8000-000000000002', 'Borrow Agent', 'AGENT', 'ACTIVE'),
  ('__borrow_tl', 'bf100000-0000-4000-8000-000000000003', 'Borrow TL', 'TL', 'ACTIVE'),
  ('__borrow_inactive', 'bf100000-0000-4000-8000-000000000004', 'Borrow Inactive', 'IT', 'INACTIVE'),
  ('__borrow_exec', 'bf100000-0000-4000-8000-000000000005', 'Borrow Executive', 'EXECUTIVE', 'ACTIVE');
insert into public.bundle(id, name) values
  ('bf200000-0000-4000-8000-000000000001', 'Borrow source'),
  ('bf200000-0000-4000-8000-000000000002', 'Borrow receiver'),
  ('bf200000-0000-4000-8000-000000000003', 'Borrow other');
insert into public.user_bundle(user_id, bundle_id) values
  ('__borrow_agent', 'bf200000-0000-4000-8000-000000000001'),
  ('__borrow_tl', 'bf200000-0000-4000-8000-000000000002');
insert into public.device(id, type, condition, status, bundle_id) values
  ('__borrow_bundled', 'MOUSE', 'GOOD', 'INVENTORY', 'bf200000-0000-4000-8000-000000000001'),
  ('__borrow_second', 'MOUSE', 'GOOD', 'INVENTORY', 'bf200000-0000-4000-8000-000000000001'),
  ('__borrow_third', 'MOUSE', 'GOOD', 'INVENTORY', 'bf200000-0000-4000-8000-000000000001'),
  ('__borrow_inventory', 'MOUSE', 'GOOD', 'INVENTORY', null);
set constraints all immediate;

set local role service_role;
do $$
begin
  begin
    perform public.create_borrow('__borrow_it', array['__borrow_bundled', '__borrow_inventory'],
      'bf200000-0000-4000-8000-000000000001', 'bf200000-0000-4000-8000-000000000002', gen_random_uuid());
    raise exception 'Accepted devices from different sources';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.create_borrow('__borrow_it', array['__borrow_bundled'], null, 'bf200000-0000-4000-8000-000000000002', gen_random_uuid());
    raise exception 'Accepted a stale source';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.create_borrow('__borrow_agent', array['__borrow_inventory'], null, 'bf200000-0000-4000-8000-000000000002', gen_random_uuid());
    raise exception 'Accepted a non-manager';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.resolve_borrow('__borrow_inactive', gen_random_uuid());
    raise exception 'Accepted an inactive manager';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.create_borrow('__borrow_it', array['__borrow_bundled', '__borrow_second'], 'bf200000-0000-4000-8000-000000000001',
  'bf200000-0000-4000-8000-000000000002', 'bf300000-0000-4000-8000-000000000001');
select public.create_borrow('__borrow_it', array['__borrow_bundled', '__borrow_second'], 'bf200000-0000-4000-8000-000000000001',
  'bf200000-0000-4000-8000-000000000002', 'bf300000-0000-4000-8000-000000000001');
select public.create_borrow('__borrow_exec', array['__borrow_inventory'], null,
  'bf200000-0000-4000-8000-000000000002', 'bf300000-0000-4000-8000-000000000002');
select public.create_borrow('__borrow_it', array['__borrow_third'], 'bf200000-0000-4000-8000-000000000001',
  'bf200000-0000-4000-8000-000000000002', 'bf300000-0000-4000-8000-000000000003');
do $$
begin
  begin
    perform public.create_borrow('__borrow_it', array['__borrow_inventory'], null, 'bf200000-0000-4000-8000-000000000003', gen_random_uuid());
    raise exception 'Accepted a second active borrow';
  exception when unique_violation then null;
  end;
end $$;
reset role;

do $$
begin
  begin
    update public.device set bundle_id = null where id = '__borrow_bundled';
    raise exception 'Released a borrowed device';
  exception when check_violation then null;
  end;
  begin
    update public.device set bundle_id = 'bf200000-0000-4000-8000-000000000003' where id = '__borrow_inventory';
    raise exception 'Assigned borrowed inventory';
  exception when check_violation then null;
  end;
  begin
    update public.device set status = 'DISPOSED' where id = '__borrow_inventory';
    raise exception 'Disposed of borrowed inventory';
  exception when check_violation then null;
  end;
  begin
    delete from public.bundle where id = 'bf200000-0000-4000-8000-000000000002';
    raise exception 'Deleted the receiving bundle';
  exception when foreign_key_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'bf100000-0000-4000-8000-000000000001', true);
set local role authenticated;
select pg_temp.check_result(
  (select count(*) from jsonb_array_elements(public.borrow_workspace()->'active') x
    where x->>'receiver' = 'Borrow receiver') = 2 and
  exists(select 1 from jsonb_array_elements(public.borrow_workspace()->'active') x
    where x->>'source' = 'Borrow source' and jsonb_array_length(x->'devices') = 3) and
  not exists(select 1 from jsonb_array_elements(public.borrow_workspace()->'devices') d where d->>'id' like '__borrow_%'),
  'manager workspace shows active borrows and hides them in the picker');
select pg_temp.check_result(
  exists(select 1 from jsonb_array_elements(public.borrow_workspace()->'bundles') b
    where b->>'name' = 'Borrow receiver' and b->'users' = '[{"name":"Borrow TL"}]'::jsonb)
  and exists(select 1 from jsonb_array_elements(public.borrow_workspace()->'bundles') b
    where b->>'name' = 'Borrow other' and b->'users' = '[]'::jsonb),
  'manager bundle picker exposes member names and empty arrays for unassigned bundles');
select pg_temp.check_result(
  not exists(select 1 from public.list_devices('__borrow_inventory', null, 'INVENTORY', 'available')) and
  exists(select 1 from public.list_devices('__borrow_inventory', null, 'INVENTORY', 'in-use')),
  'borrowed inventory is in use');
select pg_temp.check_result(
  (select count from public.available_device_counts() where type = 'MOUSE') =
    (select count(*) from public.device d where d.type = 'MOUSE' and d.status = 'INVENTORY' and d.bundle_id is null
      and not exists(select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null)),
  'borrowed inventory does not count as available');
do $$
begin
  begin
    perform public.resolve_borrow('__borrow_it', 'bf300000-0000-4000-8000-000000000001');
    raise exception 'Accepted a direct authenticated mutation';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', 'bf100000-0000-4000-8000-000000000002', true);
set local role authenticated;
select pg_temp.check_result(
  (select count(*) = 1 and bool_and(devices = '[]'::jsonb and borrowed_in = '[]'::jsonb
    and borrowed_out->0->>'counterpart' = 'Borrow receiver') from public.list_my_bundles()),
  'source member sees the device only under borrowed out');
select pg_temp.check_result(not exists(select 1 from public.device_borrow), 'personal users cannot read borrow history');
do $$
begin
  begin
    perform public.borrow_workspace();
    raise exception 'Allowed non-manager workspace access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', 'bf100000-0000-4000-8000-000000000003', true);
set local role authenticated;
select pg_temp.check_result(
  (select count(*) = 1 and bool_and(jsonb_array_length(borrowed_in) = 4
    and borrowed_out = '[]'::jsonb and devices = '[]'::jsonb
    and borrowed_in @> '[{"counterpart":null}]'::jsonb
    and borrowed_in @> '[{"counterpart":"Borrow source"}]'::jsonb
    and not (borrowed_in->0 ? 'request_id')) from public.list_my_bundles()),
  'receiving member sees active incoming devices without internal request IDs');
reset role;

-- Resolve one device and leave the other devices in the same item.
select public.resolve_borrow('__borrow_exec', (select id from public.device_borrow where device_id = '__borrow_bundled'));
select public.resolve_borrow('__borrow_exec', (select id from public.device_borrow where device_id = '__borrow_bundled'));
select pg_temp.check_result(
  (select count(*) = 2 from public.device_borrow x join public.borrow b on b.id = x.borrow_id
    where b.source_bundle_id = 'bf200000-0000-4000-8000-000000000001' and x.resolved_at is null),
  'individual return leaves other devices active in the same group');
select public.resolve_borrow('__borrow_it', x.id)
from public.device_borrow x where x.device_id in ('__borrow_second', '__borrow_third', '__borrow_inventory');

select set_config('request.jwt.claim.sub', 'bf100000-0000-4000-8000-000000000002', true);
set local role authenticated;
select pg_temp.check_result(
  (select count(*) = 1 and bool_and(devices->0->>'id' = '__borrow_bundled'
    and borrowed_in = '[]'::jsonb and borrowed_out = '[]'::jsonb) from public.list_my_bundles()),
  'returned device is back under official devices');
reset role;
select set_config('request.jwt.claim.sub', 'bf100000-0000-4000-8000-000000000001', true);
set local role authenticated;
select pg_temp.check_result(
  exists(select 1 from public.list_devices('__borrow_inventory', null, 'INVENTORY', 'available')),
  'returned inventory is available again');
select pg_temp.check_result(
  (select count(*) = 2 from public.system_log
    where type = 'BORROW_CREATED' and metadata->>'device_id' in ('__borrow_bundled', '__borrow_inventory'))
  and (select count(*) = 1 from public.system_log where type = 'BORROW_RESOLVED'
    and metadata->>'device_id' = '__borrow_bundled' and metadata->>'actor_id' = '__borrow_exec'),
  'audit records one event per transition and keeps actor attribution');
reset role;

do $$
begin
  begin
    delete from public.device where id = '__borrow_bundled';
    raise exception 'Deleted a device with resolved borrow history';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from public.bundle where id = 'bf200000-0000-4000-8000-000000000001';
    raise exception 'Deleted a source with resolved borrow history';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from public.bundle where id = 'bf200000-0000-4000-8000-000000000002';
    raise exception 'Deleted a receiver with resolved borrow history';
  exception when foreign_key_violation then null;
  end;
end $$;

rollback;
