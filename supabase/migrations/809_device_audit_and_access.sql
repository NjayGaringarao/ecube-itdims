-- Shared attribution uses the existing protected transaction/connection storage.
create function private.set_audit_context(p_actor text, p_operation uuid, p_source text) returns jsonb language plpgsql security definer
set
  search_path = '' as $ $ declare previous jsonb;

begin if p_source in ('users-management', 'devices-management') then if p_actor is null then raise exception 'Verified manager required' using errcode = '42501';

end if;

perform private.assert_user_manager(p_actor);

elsif p_source not in ('provisioning', 'devices-bootstrap')
or p_source is null
or p_actor is not null then raise exception 'Invalid system audit attribution' using errcode = '42501';

end if;

select
  jsonb_build_object(
    'actor_id',
    actor_id,
    'operation_id',
    operation_id,
    'source',
    source
  ) into previous
from
  private.user_audit_context
where
  transaction_id = txid_current()
  and backend_id = pg_backend_pid();

insert into
  private.user_audit_context(
    transaction_id,
    backend_id,
    actor_id,
    operation_id,
    source
  )
values
  (
    txid_current(),
    pg_backend_pid(),
    p_actor,
    p_operation,
    p_source
  ) on conflict (transaction_id, backend_id) do
update
set
  actor_id = excluded.actor_id,
  operation_id = excluded.operation_id,
  source = excluded.source;

return previous;

end $ $;

-- Preserve existing Users RPC behavior and restrict its accepted sources.
create
or replace function private.set_user_audit_context(p_actor text, p_operation uuid, p_source text) returns jsonb language plpgsql security definer
set
  search_path = '' as $ $ begin if p_source is null
  or p_source not in ('users-management', 'provisioning') then raise exception 'Invalid user audit source' using errcode = '42501';

end if;

return private.set_audit_context(p_actor, p_operation, p_source);

end $ $;

create function private.restore_audit_context(p_previous jsonb) returns void language sql security definer
set
  search_path = '' as $ $
select
  private.restore_user_audit_context(p_previous);

$ $;

create function private.audit_device() returns trigger language plpgsql security definer
set
  search_path = '' as $ $ declare field text;

before_value jsonb;

after_value jsonb;

changes jsonb := '{}' :: jsonb;

actor text;

operation uuid;

origin text;

request_role text := current_setting('role', true);

metadata jsonb;

target text;

begin target := case
  when tg_op = 'DELETE' then old.id
  else new.id
end;

foreach field in array array ['type','brand','model','serial_no','condition','status','bundle_id'] loop before_value := case
  when tg_op = 'INSERT' then 'null' :: jsonb
  else to_jsonb(old) -> field
end;

after_value := case
  when tg_op = 'DELETE' then 'null' :: jsonb
  else to_jsonb(new) -> field
end;

if tg_op <> 'UPDATE'
or before_value is distinct
from
  after_value then changes := changes || jsonb_build_object(
    field,
    jsonb_build_object('old', before_value, 'new', after_value)
  );

end if;

end loop;

if changes = '{}' :: jsonb then return null;

end if;

if request_role = 'authenticated' then actor := private.actor_id();

if actor is null then raise exception 'Active actor required' using errcode = '42501';

end if;

origin := 'authenticated';

else
select
  actor_id,
  operation_id,
  source into actor,
  operation,
  origin
from
  private.user_audit_context
where
  transaction_id = txid_current()
  and backend_id = pg_backend_pid();

origin := coalesce(
  origin,
  case
    when request_role = 'service_role' then 'service-role'
    else 'manual-sql'
  end
);

end if;

metadata := jsonb_build_object(
  'device_id',
  target,
  'actor_id',
  actor,
  'source',
  origin,
  'stage',
  'device',
  'changes',
  changes
);

if operation is not null then metadata := metadata || jsonb_build_object('operation_id', operation);

end if;

insert into
  public.system_log(title, type, metadata)
values
  (
    case
      tg_op
      when 'INSERT' then 'Device created'
      when 'DELETE' then 'Device deleted'
      else 'Device updated'
    end,
    (
      case
        tg_op
        when 'INSERT' then 'DEVICE_CREATED'
        when 'DELETE' then 'DEVICE_DELETED'
        else 'DEVICE_UPDATED'
      end
    ) :: public.system_log_type_enum,
    metadata
  );

if tg_op = 'UPDATE'
and old.status is distinct
from
  new.status then
insert into
  public.system_log(title, type, metadata)
values
  (
    'Device status changed',
    'DEVICE_STATUS_CHANGED',
    metadata
  );

end if;

return null;

end $ $;

create trigger audit_device
after
insert
  or
update
  or delete on public.device for each row execute function private.audit_device();

-- Clients read under manager RLS; writes must use validated transaction entry points.
revoke
insert
,
update
,
  delete on public.device
from
  anon,
  authenticated;

drop policy manager_write on public.device;

revoke all on function private.set_audit_context(text, uuid, text),
private.restore_audit_context(jsonb),
private.audit_device()
from
  public,
  anon,
  authenticated,
  service_role;

-- Validate the editable projection at the RPC boundary, including bootstrap callers.
create function private.validate_device(p_values jsonb) returns void language plpgsql
set
  search_path = '' as $ $ declare field text;

maximum integer;

begin if jsonb_typeof(p_values) is distinct
from
  'object' then raise exception 'Device object required' using errcode = '22023';

end if;

if p_values - array ['id','type','brand','model','serial_no','condition','status'] <> '{}' :: jsonb then raise exception 'Unsupported device fields' using errcode = '22023';

end if;

foreach field in array array ['id','brand','model','serial_no','type','condition','status'] loop maximum := case
  when field = 'brand' then 100
  else 120
end;

if jsonb_typeof(p_values -> field) is distinct
from
  'string'
  or btrim(p_values ->> field) = ''
  or p_values ->> field <> btrim(p_values ->> field)
  or length(p_values ->> field) > maximum then raise exception 'Invalid device field: %',
  field using errcode = '22023';

end if;

end loop;

perform (p_values ->> 'type') :: public.device_type_enum,
(p_values ->> 'condition') :: public.device_condition_enum,
(p_values ->> 'status') :: public.device_status_enum;

end $ $;

revoke all on function private.validate_device(jsonb)
from
  public,
  anon,
  authenticated,
  service_role;

-- Validate bootstrap inventory while permitting absent/null/blank brand, model, and serial.
-- Normal device creation/editing continues using the stricter validate_device helper.
create function private.validate_bootstrap_device(p_values jsonb) returns void language plpgsql
set
  search_path = '' as $ $ declare field text;

value text;

maximum integer;

begin if jsonb_typeof(p_values) is distinct
from
  'object' then raise exception 'Device object required' using errcode = '22023';

end if;

if p_values - array ['id','type','brand','model','serial_no','condition','status'] <> '{}' :: jsonb then raise exception 'Unsupported device fields' using errcode = '22023';

end if;

foreach field in array array ['id','type','condition','status'] loop value := p_values ->> field;

if jsonb_typeof(p_values -> field) is distinct
from
  'string'
  or btrim(value) = ''
  or value <> btrim(value)
  or length(value) > 120 then raise exception 'Invalid device field: %',
  field using errcode = '22023';

end if;

end loop;

foreach field in array array ['brand','model','serial_no'] loop value := coalesce(p_values ->> field, '');

maximum := case
  when field = 'brand' then 100
  else 120
end;

if (
  p_values ? field
  and jsonb_typeof(p_values -> field) not in ('string', 'null')
)
or value <> btrim(value)
or length(value) > maximum then raise exception 'Invalid device field: %',
field using errcode = '22023';

end if;

end loop;

perform (p_values ->> 'type') :: public.device_type_enum,
(p_values ->> 'condition') :: public.device_condition_enum,
(p_values ->> 'status') :: public.device_status_enum;

end $ $;

revoke all on function private.validate_bootstrap_device(jsonb)
from
  public,
  anon,
  authenticated,
  service_role;