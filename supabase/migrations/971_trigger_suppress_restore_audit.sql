-- Suppress entity-level audit events only within the protected batch restore.
create or replace function private.audit_user_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  field text;
  before_value jsonb;
  after_value jsonb;
  changes jsonb := '{}'::jsonb;
  actor text;
  actor_name text;
  operation uuid;
  origin text;
  request_role text := current_setting('role', true);
  metadata jsonb;
begin
  if private.is_application_restore_batch() then
    return null;
  end if;

  foreach field in array array['name', 'role', 'status', 'picture_file_id'] loop
    before_value := case when tg_op = 'INSERT' then 'null'::jsonb else to_jsonb(old)->field end;
    after_value := to_jsonb(new)->field;
    if tg_op = 'INSERT' or before_value is distinct from after_value then
      changes := changes || jsonb_build_object(
        field, jsonb_build_object('old', before_value, 'new', after_value)
      );
    end if;
  end loop;

  if changes = '{}'::jsonb then return null; end if;

  if request_role = 'authenticated' then
    select id, name into actor, actor_name
    from public."user"
    where auth_id = auth.uid() and status = 'ACTIVE';
    if actor is null then
      raise exception 'Active profile required for audit attribution' using errcode = '42501';
    end if;
    origin := 'authenticated';
  else
    select context.actor_id, context.actor_name, context.operation_id, context.source
    into actor, actor_name, operation, origin
    from private.user_audit_context context
    where transaction_id = txid_current() and backend_id = pg_backend_pid();
    if origin is null then
      origin := case when request_role = 'service_role' then 'service-role' else 'manual-sql' end;
    end if;
  end if;

  metadata := jsonb_build_object(
    'user_id', new.id,
    'user_name', new.name,
    'actor_id', actor,
    'actor_name', actor_name,
    'source', origin,
    'stage', 'profile',
    'changes', changes
  );
  if operation is not null then
    metadata := metadata || jsonb_build_object('operation_id', operation);
  end if;

  insert into public.system_log(title, type, metadata)
  values (
    case when tg_op = 'INSERT' then 'User created' else 'User updated' end,
    case when tg_op = 'INSERT' then 'USER_CREATED'::public.system_log_type_enum
      else 'USER_UPDATED'::public.system_log_type_enum end,
    metadata
  );

  if tg_op = 'UPDATE' and old.status = 'ACTIVE' and new.status = 'INACTIVE' then
    insert into public.system_log(title, type, metadata)
    values ('User disabled', 'USER_DISABLED', metadata);
  end if;
  return null;
end
$$;

create or replace function private.audit_device() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  field text;
  before_value jsonb;
  after_value jsonb;
  changes jsonb := '{}'::jsonb;
  actor text;
  actor_name text;
  operation uuid;
  origin text;
  request_role text := current_setting('role', true);
  metadata jsonb;
  target text;
begin
  if private.is_application_restore_batch() then
    return null;
  end if;

  target := case when tg_op = 'DELETE' then old.id else new.id end;
  foreach field in array array['type','brand','model','serial_no','condition','status','bundle_id'] loop
    before_value := case when tg_op = 'INSERT' then 'null'::jsonb else to_jsonb(old)->field end;
    after_value := case when tg_op = 'DELETE' then 'null'::jsonb else to_jsonb(new)->field end;
    if tg_op <> 'UPDATE' or before_value is distinct from after_value then
      changes := changes || jsonb_build_object(
        field, jsonb_build_object('old', before_value, 'new', after_value)
      );
    end if;
  end loop;
  if changes = '{}'::jsonb then return null; end if;

  if request_role = 'authenticated' then
    select id, name into actor, actor_name
    from public."user"
    where auth_id = auth.uid() and status = 'ACTIVE';
    if actor is null then
      raise exception 'Active actor required' using errcode = '42501';
    end if;
    origin := 'authenticated';
  else
    select context.actor_id, context.actor_name, context.operation_id, context.source
    into actor, actor_name, operation, origin
    from private.user_audit_context context
    where transaction_id = txid_current() and backend_id = pg_backend_pid();
    origin := coalesce(
      origin, case when request_role = 'service_role' then 'service-role' else 'manual-sql' end
    );
  end if;

  metadata := jsonb_build_object(
    'device_id', target,
    'actor_id', actor,
    'actor_name', actor_name,
    'source', origin,
    'stage', 'device',
    'changes', changes
  );
  if operation is not null then
    metadata := metadata || jsonb_build_object('operation_id', operation);
  end if;

  insert into public.system_log(title, type, metadata)
  values (
    case tg_op when 'INSERT' then 'Device created'
      when 'DELETE' then 'Device deleted' else 'Device updated' end,
    (case tg_op when 'INSERT' then 'DEVICE_CREATED'
      when 'DELETE' then 'DEVICE_DELETED' else 'DEVICE_UPDATED' end)::public.system_log_type_enum,
    metadata
  );
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.system_log(title, type, metadata)
    values ('Device status changed', 'DEVICE_STATUS_CHANGED', metadata);
  end if;
  return null;
end
$$;

create or replace function private.capture_bundle_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_application_restore_batch() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_table_name = 'bundle' then
    perform private.queue_bundle_audit(
      case when tg_op = 'DELETE' then old.id else new.id end,
      tg_op = 'INSERT'
    );
  else
    if tg_op <> 'INSERT' then perform private.queue_bundle_audit(old.bundle_id); end if;
    if tg_op <> 'DELETE' then perform private.queue_bundle_audit(new.bundle_id); end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

create or replace function private.flush_bundle_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  item record;
  after_value jsonb;
  event public.system_log_type_enum;
begin
  if private.is_application_restore_batch() then return null; end if;

  for item in
    delete from private.bundle_audit_pending
    where transaction_id = txid_current()
      and backend_id = pg_backend_pid()
    returning *
  loop
    after_value := private.bundle_snapshot(item.bundle_id);
    if item.before_value is not distinct from after_value then continue; end if;
    event := case
      when item.before_value is null then 'BUNDLE_CREATED'
      when after_value is null then 'BUNDLE_DELETED'
      else 'BUNDLE_UPDATED'
    end;
    insert into public.system_log(title, type, metadata)
    values (
      case event when 'BUNDLE_CREATED' then 'Bundle created'
        when 'BUNDLE_DELETED' then 'Bundle deleted' else 'Bundle updated' end,
      event,
      item.attribution || jsonb_build_object(
        'bundle_id', item.bundle_id,
        'stage', 'bundle',
        'old', item.before_value,
        'new', after_value
      )
    );
  end loop;
  return null;
end
$$;

create or replace function private.audit_deployment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  context jsonb;
  target uuid;
  event public.system_log_type_enum;
  old_value jsonb;
  new_value jsonb;
begin
  if private.is_application_restore_batch() then return null; end if;
  if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;

  target := case when tg_op = 'DELETE' then old.id else new.id end;
  select jsonb_build_object(
    'actor_id', context_row.actor_id,
    'actor_name', context_row.actor_name,
    'operation_id', context_row.operation_id,
    'source', context_row.source
  ) into context
  from private.user_audit_context context_row
  where transaction_id = txid_current() and backend_id = pg_backend_pid();

  if current_setting('role', true) = 'authenticated' then
    context := jsonb_build_object(
      'actor_id', private.actor_id(),
      'actor_name', (select name from public."user" where id = private.actor_id()),
      'source', 'authenticated'
    );
  end if;
  context := coalesce(context, jsonb_build_object(
    'actor_id', null,
    'actor_name', null,
    'source', case when current_setting('role', true) = 'service_role'
      then 'service-role' else 'manual-sql' end
  ));

  if tg_op <> 'INSERT' then
    old_value := to_jsonb(old) || jsonb_build_object(
      'room_name', (select name from public.room where id = old.room_id)
    );
  end if;
  if tg_op <> 'DELETE' then
    new_value := to_jsonb(new) || jsonb_build_object(
      'room_name', (select name from public.room where id = new.room_id)
    );
  end if;

  event := case tg_op when 'INSERT' then 'DEPLOYMENT_CREATED'
    when 'DELETE' then 'DEPLOYMENT_DELETED' else 'DEPLOYMENT_UPDATED' end;
  insert into public.system_log(title, type, metadata)
  values (
    case tg_op when 'INSERT' then 'Deployment created'
      when 'DELETE' then 'Deployment deleted' else 'Deployment updated' end,
    event,
    context || jsonb_build_object(
      'deployment_id', target,
      'stage', 'deployment',
      'old', old_value,
      'new', new_value
    )
  );
  if tg_op = 'UPDATE' then
    update public.bundle set updated_at = clock_timestamp()
    where deployment_id = target;
  end if;
  return null;
end
$$;
