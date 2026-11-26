-- Atomically reconstruct public application state and write one summary event.
create function public.restore_application(
  p_rooms jsonb,
  p_users jsonb,
  p_devices jsonb,
  p_bundles jsonb,
  p_deployments jsonb,
  p_package_fingerprint text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  user_row public."user";
  device_row public.device;
  bundle_row public.bundle;
  deployment_row public.deployment;
  target_room uuid;
  actual_bundle_name text;
  expected_bundle_name text;
  previous_context jsonb;
  user_count integer := 0;
  device_count integer := 0;
  bundle_count integer := 0;
  deployment_count integer := 0;
  membership_count integer := 0;
  assignment_count integer := 0;
  created boolean := false;
begin
  if jsonb_typeof(p_rooms) is distinct from 'array'
    or jsonb_typeof(p_users) is distinct from 'array'
    or jsonb_typeof(p_devices) is distinct from 'array'
    or jsonb_typeof(p_bundles) is distinct from 'array'
    or jsonb_typeof(p_deployments) is distinct from 'array' then
    raise exception 'Invalid application restore payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_users) = 0
    or p_package_fingerprint is null
    or p_package_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid application restore payload' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(p_rooms) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception 'Invalid room entry' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(item)) <> 2
      or item - array['id','name'] <> '{}'::jsonb
      or jsonb_typeof(item->'id') is distinct from 'string'
      or item->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or jsonb_typeof(item->'name') is distinct from 'string'
      or nullif(btrim(item->>'name'), '') is null
      or item->>'name' <> btrim(item->>'name')
      or length(item->>'name') > 120 then
      raise exception 'Invalid room entry' using errcode = '22023';
    end if;
  end loop;
  if jsonb_array_length(p_rooms) = 0
    or (select count(*) from jsonb_array_elements(p_rooms))
      <> (select count(distinct lower(payload_row.value->>'name'))
          from jsonb_array_elements(p_rooms) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_rooms))
      <> (select count(distinct (payload_row.value->>'id')::uuid)
          from jsonb_array_elements(p_rooms) as payload_row(value)) then
    raise exception 'Duplicate or missing room entries' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(p_users) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception 'Invalid user entry' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(item)) <> 6
      or item - array['id','auth_id','name','username','role','status'] <> '{}'::jsonb
      or jsonb_typeof(item->'id') is distinct from 'string'
      or nullif(btrim(item->>'id'), '') is null
      or item->>'id' <> btrim(item->>'id')
      or length(item->>'id') > 120
      or jsonb_typeof(item->'auth_id') is distinct from 'string'
      or item->>'auth_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or jsonb_typeof(item->'name') is distinct from 'string'
      or nullif(btrim(item->>'name'), '') is null
      or item->>'name' <> btrim(item->>'name')
      or length(item->>'name') > 120
      or jsonb_typeof(item->'username') is distinct from 'string'
      or length(item->>'username') > 64
      or item->>'username' !~ '^[a-z0-9]+([._][a-z0-9]+)*$'
      or jsonb_typeof(item->'role') is distinct from 'string'
      or jsonb_typeof(item->'status') is distinct from 'string' then
      raise exception 'Invalid user entry' using errcode = '22023';
    end if;
    perform (item->>'role')::public.role_enum, (item->>'status')::public.user_status_enum;
    if not exists (
      select 1 from auth.users account
      where account.id = (item->>'auth_id')::uuid
        and lower(account.email) = lower(item->>'username') || '@gmail.com'
    ) then
      raise exception 'Auth identity does not match the restore user' using errcode = '22023';
    end if;
  end loop;
  if (select count(*) from jsonb_array_elements(p_users))
      <> (select count(distinct payload_row.value->>'id')
          from jsonb_array_elements(p_users) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_users))
      <> (select count(distinct (payload_row.value->>'auth_id')::uuid)
          from jsonb_array_elements(p_users) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_users))
      <> (select count(distinct lower(payload_row.value->>'username'))
          from jsonb_array_elements(p_users) as payload_row(value))
    or not exists (
      select 1 from jsonb_array_elements(p_users) as u(value)
      where u.value->>'status' = 'ACTIVE' and u.value->>'role' in ('IT','EXECUTIVE')
    ) then
    raise exception 'Duplicate users or no active manager in restore payload' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(p_devices) loop
    perform private.validate_device(item);
  end loop;
  if (select count(*) from jsonb_array_elements(p_devices))
      <> (select count(distinct payload_row.value->>'id')
          from jsonb_array_elements(p_devices) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_devices)
        where nullif(value->>'serial_no', '') is not null)
      <> (select count(distinct lower(payload_row.value->>'serial_no'))
          from jsonb_array_elements(p_devices) as payload_row(value)
          where nullif(payload_row.value->>'serial_no', '') is not null) then
    raise exception 'Duplicate device ID or serial number' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(p_bundles) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception 'Invalid bundle entry' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(item)) <> 3
      or item - array['name','user_ids','device_ids'] <> '{}'::jsonb
      or jsonb_typeof(item->'name') is distinct from 'string'
      or nullif(btrim(item->>'name'), '') is null
      or item->>'name' <> btrim(item->>'name')
      or length(item->>'name') > 120
      or jsonb_typeof(item->'user_ids') is distinct from 'array'
      or jsonb_typeof(item->'device_ids') is distinct from 'array' then
      raise exception 'Invalid bundle entry' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(item->'user_ids') as entry(value)
      where jsonb_typeof(entry.value) is distinct from 'string'
        or nullif(btrim(entry.value #>> '{}'), '') is null
        or entry.value #>> '{}' <> btrim(entry.value #>> '{}')
        or length(entry.value #>> '{}') > 120
    ) or exists (
      select 1 from jsonb_array_elements(item->'device_ids') as entry(value)
      where jsonb_typeof(entry.value) is distinct from 'string'
        or nullif(btrim(entry.value #>> '{}'), '') is null
        or entry.value #>> '{}' <> btrim(entry.value #>> '{}')
        or length(entry.value #>> '{}') > 120
    ) then
      raise exception 'Invalid bundle assignment' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements_text(item->'user_ids'))
        <> (select count(distinct entry.value)
            from jsonb_array_elements_text(item->'user_ids') as entry(value))
      or (select count(*) from jsonb_array_elements_text(item->'device_ids'))
        <> (select count(distinct entry.value)
            from jsonb_array_elements_text(item->'device_ids') as entry(value)) then
      raise exception 'Duplicate bundle assignment' using errcode = '22023';
    end if;
  end loop;
  if (select count(*) from jsonb_array_elements(p_bundles))
      <> (select count(distinct lower(payload_row.value->>'name'))
          from jsonb_array_elements(p_bundles) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_bundles) bundle,
          lateral jsonb_array_elements_text(bundle.value->'device_ids') device(device_id))
      <> (select count(distinct device.device_id)
          from jsonb_array_elements(p_bundles) bundle,
            lateral jsonb_array_elements_text(bundle.value->'device_ids') device(device_id))
    or exists (
      select 1
      from jsonb_array_elements(p_bundles) bundle,
        lateral jsonb_array_elements_text(bundle.value->'user_ids') user_id(value)
      where not exists (
        select 1 from jsonb_array_elements(p_users) as payload_user(value)
        where payload_user.value->>'id' = user_id.value
      )
    )
    or exists (
      select 1
      from jsonb_array_elements(p_bundles) bundle,
        lateral jsonb_array_elements_text(bundle.value->'device_ids') device_id(value)
      where not exists (
        select 1 from jsonb_array_elements(p_devices) as payload_device(value)
        where payload_device.value->>'id' = device_id.value
      )
    ) then
    raise exception 'Invalid or duplicate bundle references' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(p_deployments) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception 'Invalid deployment entry' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(item)) <> 6
      or item - array['room_name','bundle_name','name','coordinate_x','coordinate_y','type'] <> '{}'::jsonb
      or jsonb_typeof(item->'room_name') is distinct from 'string'
      or jsonb_typeof(item->'bundle_name') is distinct from 'string'
      or jsonb_typeof(item->'name') is distinct from 'string'
      or nullif(btrim(item->>'room_name'), '') is null
      or nullif(btrim(item->>'bundle_name'), '') is null
      or nullif(btrim(item->>'name'), '') is null
      or item->>'room_name' <> btrim(item->>'room_name')
      or item->>'bundle_name' <> btrim(item->>'bundle_name')
      or item->>'name' <> btrim(item->>'name')
      or length(item->>'room_name') > 120
      or length(item->>'bundle_name') > 120
      or length(item->>'name') > 120
      or jsonb_typeof(item->'coordinate_x') is distinct from 'number'
      or jsonb_typeof(item->'coordinate_y') is distinct from 'number'
      or (item->>'coordinate_x')::numeric <> trunc((item->>'coordinate_x')::numeric)
      or (item->>'coordinate_y')::numeric <> trunc((item->>'coordinate_y')::numeric)
      or (item->>'coordinate_x')::numeric not between -2147483648 and 2147483647
      or (item->>'coordinate_y')::numeric not between -2147483648 and 2147483647
      or jsonb_typeof(item->'type') is distinct from 'string'
      or item->>'type' not in ('WORKSTATION','NETWORK') then
      raise exception 'Invalid deployment entry' using errcode = '22023';
    end if;
  end loop;
  if (select count(*) from jsonb_array_elements(p_deployments))
      <> (select count(distinct lower(payload_row.value->>'bundle_name'))
          from jsonb_array_elements(p_deployments) as payload_row(value))
    or (select count(*) from jsonb_array_elements(p_deployments))
      <> (select count(distinct (
        lower(payload_row.value->>'room_name'),
        (payload_row.value->>'coordinate_x')::integer,
        (payload_row.value->>'coordinate_y')::integer
      )) from jsonb_array_elements(p_deployments) as payload_row(value))
    or exists (
      select 1 from jsonb_array_elements(p_deployments) as placement(value)
      where not exists (
        select 1 from jsonb_array_elements(p_bundles) as bundle(value)
        where lower(bundle.value->>'name') = lower(placement.value->>'bundle_name')
      )
      or not exists (
        select 1 from jsonb_array_elements(p_rooms) as room(value)
        where lower(room.value->>'name') = lower(placement.value->>'room_name')
      )
    ) then
    raise exception 'Duplicate or invalid deployment reference' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(724061);
  lock table public."user", public.device, public.bundle, public.user_bundle,
    public.deployment, public.room, public.borrow, public.device_borrow,
    public.file, public.sticker_print_candidate, public.system_log, auth.users
    in share row exclusive mode;

  if exists (
    select 1
    from jsonb_array_elements(p_users) as expected(value)
    where not exists (
      select 1 from auth.users account
      where account.id = (expected.value->>'auth_id')::uuid
        and lower(account.email) =
          lower(expected.value->>'username') || '@gmail.com'
    )
  ) then
    raise exception 'Auth identity changed during application restore' using errcode = '23514';
  end if;

  if (select count(*) from public.room) <> jsonb_array_length(p_rooms)
    or exists (
      select 1 from jsonb_array_elements(p_rooms) as expected(value)
      where not exists (
        select 1 from public.room actual
        where actual.id = (expected.value->>'id')::uuid
          and actual.name = expected.value->>'name'
      )
    ) then
    raise exception 'Target rooms do not match the backup manifest' using errcode = '23514';
  end if;

  if exists (select 1 from public.borrow)
    or exists (select 1 from public.device_borrow)
    or exists (select 1 from public.file)
    or exists (select 1 from public.sticker_print_candidate)
    or exists (
      select 1 from public.system_log
      where coalesce(metadata->>'source', '') not in ('initial-provisioning','application-restore')
    )
    or exists (
      select 1 from auth.users account
      where not exists (
        select 1 from jsonb_array_elements(p_users) as expected(value)
        where (expected.value->>'auth_id')::uuid = account.id
      )
    )
    or (select count(*) from auth.users)
      <> (select count(*) from jsonb_array_elements(p_users)) then
    raise exception 'Target contains unrelated restore data' using errcode = '23514';
  end if;

  if exists (
    select 1 from public."user" actual
    where not exists (
      select 1 from jsonb_array_elements(p_users) as expected(value)
      where expected.value->>'id' = actual.id
        and (expected.value->>'auth_id')::uuid = actual.auth_id
        and expected.value->>'name' = actual.name
        and expected.value->>'role' = actual.role::text
        and expected.value->>'status' = actual.status::text
        and actual.picture_file_id is null
    )
  ) or exists (
    select 1 from public.device actual
    where not exists (
      select 1 from jsonb_array_elements(p_devices) as expected(value)
      where expected.value->>'id' = actual.id
        and expected.value->>'type' = actual.type::text
        and nullif(expected.value->>'brand', '') is not distinct from actual.brand
        and nullif(expected.value->>'model', '') is not distinct from actual.model
        and nullif(expected.value->>'serial_no', '') is not distinct from actual.serial_no
        and expected.value->>'condition' = actual.condition::text
        and expected.value->>'status' = actual.status::text
    )
  ) or exists (
    select 1 from public.bundle actual
    where not exists (
      select 1 from jsonb_array_elements(p_bundles) as expected(value)
      where lower(expected.value->>'name') = lower(actual.name)
    )
  ) then
    raise exception 'Target contains records outside the backup' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.deployment actual
    left join public.bundle owner on owner.deployment_id = actual.id
    where owner.id is null or not exists (
      select 1 from jsonb_array_elements(p_deployments) as expected(value)
      join public.room room on lower(room.name) = lower(expected.value->>'room_name')
      where lower(expected.value->>'bundle_name') = lower(owner.name)
        and room.id = actual.room_id
        and expected.value->>'name' = actual.name
        and (expected.value->>'coordinate_x')::integer = actual.coordinate_x
        and (expected.value->>'coordinate_y')::integer = actual.coordinate_y
        and expected.value->>'type' = actual.type::text
    )
  ) or exists (
    select 1 from public.bundle actual
    where actual.deployment_id is not null
      and not exists (
        select 1 from jsonb_array_elements(p_deployments) as expected(value)
        where lower(expected.value->>'bundle_name') = lower(actual.name)
      )
  ) then
    raise exception 'Target deployment differs from the backup' using errcode = '23514';
  end if;

  for item in select value from jsonb_array_elements(p_bundles) loop
    select * into bundle_row from public.bundle
    where lower(name) = lower(item->>'name');
    if found then
      if bundle_row.name <> item->>'name'
        or array(
          select user_id from public.user_bundle
          where bundle_id = bundle_row.id order by user_id
        ) is distinct from array(
          select jsonb_array_elements_text(item->'user_ids') order by 1
        )
        or array(
          select id from public.device
          where bundle_id = bundle_row.id order by id
        ) is distinct from array(
          select jsonb_array_elements_text(item->'device_ids') order by 1
        ) then
        raise exception 'Existing bundle differs from the backup' using errcode = '23505';
      end if;
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_devices) loop
    select * into device_row from public.device where id = item->>'id';
    if found then
      if (device_row.type::text, device_row.brand, device_row.model, device_row.serial_no,
          device_row.condition::text, device_row.status::text)
        is distinct from (
          item->>'type', nullif(item->>'brand', ''), nullif(item->>'model', ''),
          nullif(item->>'serial_no', ''), item->>'condition', item->>'status'
        ) then
        raise exception 'Existing device differs from the backup' using errcode = '23505';
      end if;
      actual_bundle_name := null;
      if device_row.bundle_id is not null then
        select name into actual_bundle_name from public.bundle where id = device_row.bundle_id;
      end if;
      expected_bundle_name := null;
      select bundle.value->>'name' into expected_bundle_name
      from jsonb_array_elements(p_bundles) as bundle(value),
        lateral jsonb_array_elements_text(bundle.value->'device_ids') as device_id(value)
      where device_id.value = item->>'id'
      limit 1;
      if actual_bundle_name is not null
        and lower(actual_bundle_name) is distinct from lower(expected_bundle_name) then
        raise exception 'Existing device assignment differs from the backup' using errcode = '23505';
      end if;
      if expected_bundle_name is null and actual_bundle_name is not null then
        raise exception 'Unexpected device assignment in target' using errcode = '23505';
      end if;
    end if;
  end loop;

  previous_context := private.set_audit_context(
    null, gen_random_uuid(), 'application-restore-batch'
  );

  for item in select value from jsonb_array_elements(p_users) loop
    select * into user_row from public."user" where id = item->>'id';
    if not found then
      if exists (select 1 from public."user" where auth_id = (item->>'auth_id')::uuid) then
        raise exception 'Auth identity already belongs to another profile' using errcode = '23505';
      end if;
      insert into public."user"(id, auth_id, name, role, status)
      values (
        item->>'id',
        (item->>'auth_id')::uuid,
        item->>'name',
        (item->>'role')::public.role_enum,
        (item->>'status')::public.user_status_enum
      );
      user_count := user_count + 1;
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_devices) loop
    select * into device_row from public.device where id = item->>'id';
    if not found then
      insert into public.device(id, type, brand, model, serial_no, condition, status)
      values (
        item->>'id',
        (item->>'type')::public.device_type_enum,
        nullif(item->>'brand', ''),
        nullif(item->>'model', ''),
        nullif(item->>'serial_no', ''),
        (item->>'condition')::public.device_condition_enum,
        (item->>'status')::public.device_status_enum
      );
      device_count := device_count + 1;
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_bundles) loop
    select * into bundle_row from public.bundle
    where lower(name) = lower(item->>'name');
    if not found then
      insert into public.bundle(name) values (item->>'name') returning * into bundle_row;
      bundle_count := bundle_count + 1;
      membership_count := membership_count
        + jsonb_array_length(item->'user_ids');
      assignment_count := assignment_count
        + jsonb_array_length(item->'device_ids');
      perform private.save_bundle(
        bundle_row.id,
        bundle_row.name,
        array(select jsonb_array_elements_text(item->'user_ids') order by 1),
        array(select jsonb_array_elements_text(item->'device_ids') order by 1)
      );
    end if;
  end loop;

  for item in select value from jsonb_array_elements(p_deployments) loop
    select id into target_room from public.room
    where lower(name) = lower(item->>'room_name');
    select * into bundle_row from public.bundle
    where lower(name) = lower(item->>'bundle_name') for update;
    if bundle_row.deployment_id is null then
      insert into public.deployment(room_id, name, coordinate_x, coordinate_y, type)
      values (
        target_room,
        item->>'name',
        (item->>'coordinate_x')::integer,
        (item->>'coordinate_y')::integer,
        (item->>'type')::public.deployment_type_enum
      ) returning * into deployment_row;
      update public.bundle
      set deployment_id = deployment_row.id
      where id = bundle_row.id;
      deployment_count := deployment_count + 1;
    end if;
  end loop;

  created := user_count + device_count + bundle_count + deployment_count > 0;
  if created then
    insert into public.system_log(title, type, metadata)
    values (
      'Application restored',
      'SYSTEM_RESTORED',
      jsonb_build_object(
        'actor_id', null,
        'actor_name', null,
        'source', 'application-restore',
        'stage', 'system-restore',
        'package_fingerprint', p_package_fingerprint,
        'counts', jsonb_build_object(
          'users', user_count,
          'devices', device_count,
          'bundles', bundle_count,
          'memberships', membership_count,
          'device_assignments', assignment_count,
          'deployments', deployment_count
        )
      )
    );
  end if;
  perform private.restore_audit_context(previous_context);

  return jsonb_build_object(
    'created', created,
    'counts', jsonb_build_object(
      'users', user_count,
      'devices', device_count,
      'bundles', bundle_count,
      'memberships', membership_count,
      'device_assignments', assignment_count,
      'deployments', deployment_count
    )
  );
end
$$;

revoke all on function public.restore_application(jsonb,jsonb,jsonb,jsonb,jsonb,text)
from public, anon, authenticated;
grant execute on function public.restore_application(jsonb,jsonb,jsonb,jsonb,jsonb,text)
to service_role;

create or replace function public.provision_user(
  p_auth uuid,
  p_values jsonb,
  p_source text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  previous_context jsonb;
  existing public."user";
begin
  if jsonb_typeof(p_values) is distinct from 'object'
    or p_values - array['id','name','username','role','status'] <> '{}'::jsonb
    or exists (
      select 1
      from unnest(array['id','name','username','role','status']) field
      where jsonb_typeof(p_values->field) is distinct from 'string'
    )
    or nullif(btrim(p_values->>'id'), '') is null
    or p_values->>'id' <> btrim(p_values->>'id')
    or length(p_values->>'id') > 120
    or nullif(btrim(p_values->>'name'), '') is null
    or p_values->>'name' <> btrim(p_values->>'name')
    or length(p_values->>'name') > 120
    or p_values->>'username' !~ '^[a-z0-9]+([._][a-z0-9]+)*$'
    or length(p_values->>'username') > 64
    or p_values->>'role' not in ('EXECUTIVE','TL','IT','AGENT')
    or p_values->>'status' not in ('ACTIVE','INACTIVE')
    or p_source is distinct from 'initial-provisioning' then
    raise exception 'Invalid user provisioning input' using errcode = '22023';
  end if;

  if not exists (
    select 1 from auth.users
    where id = p_auth
      and lower(email) = lower(p_values->>'username') || '@gmail.com'
  ) then
    raise exception 'Auth identity does not match the configured username' using errcode = '22023';
  end if;

  select * into existing from public."user" where id = p_values->>'id' for update;
  if found then
    if (existing.auth_id, existing.name, existing.role::text, existing.status::text)
      is distinct from (
        p_auth, p_values->>'name', p_values->>'role', p_values->>'status'
      ) then
      raise exception 'Existing user differs; no changes made' using errcode = '23505';
    end if;
    return;
  end if;

  if exists (select 1 from public."user" where auth_id = p_auth) then
    raise exception 'Auth identity already belongs to another profile' using errcode = '23505';
  end if;

  previous_context := private.set_audit_context(null, null, p_source);
  insert into public."user"(id, auth_id, name, role, status)
  values (
    p_values->>'id', p_auth, p_values->>'name',
    (p_values->>'role')::public.role_enum,
    (p_values->>'status')::public.user_status_enum
  );
  perform private.restore_audit_context(previous_context);
end
$$;

drop function public.restore_device(jsonb);
drop function public.restore_bundle(jsonb);
drop function public.restore_deployment(jsonb);
