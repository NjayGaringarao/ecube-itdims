-- Audit device creation, meaningful updates, status changes, and deletion atomically.
create function private.audit_device() returns trigger language plpgsql security definer
set
  search_path = '' as $$ declare field text;

before_value jsonb;

after_value jsonb;

changes jsonb := '{}' :: jsonb;

actor text;

actor_name text;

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

if request_role = 'authenticated' then
select id, name into actor, actor_name from public."user"
where auth_id = auth.uid() and status = 'ACTIVE';

if actor is null then raise exception 'Active actor required' using errcode = '42501';

end if;

origin := 'authenticated';

else
select
  context.actor_id,
  context.actor_name,
  context.operation_id,
  context.source into actor,
  actor_name,
  operation,
  origin
from
  private.user_audit_context context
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
  'actor_name',
  actor_name,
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

end $$;

create trigger audit_device
after
insert
  or
update
  or delete on public.device for each row execute function private.audit_device();


revoke all on function private.audit_device()
from public, anon, authenticated, service_role;
