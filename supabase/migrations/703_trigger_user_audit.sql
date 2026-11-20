-- Audit public user changes atomically, using session identity or protected RPC context.
-- Whitelist profile fields; credentials and Auth metadata never enter these events.
create function private.audit_user_profile() returns trigger language plpgsql security definer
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

begin foreach field in array array ['name', 'role', 'status', 'picture_file_id'] loop before_value := case
  when tg_op = 'INSERT' then 'null' :: jsonb
  else to_jsonb(old) -> field
end;

after_value := to_jsonb(new) -> field;

if tg_op = 'INSERT'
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

if request_role = 'authenticated' then -- Ignore supplied audit context for authenticated clients; derive their actor.
select
  id,
  name into actor,
  actor_name
from
  public."user"
where
  auth_id = auth.uid()
  and status = 'ACTIVE';

if actor is null then raise exception 'Active profile required for audit attribution' using errcode = '42501';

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

if origin is null then origin := case
  when request_role = 'service_role' then 'service-role'
  else 'manual-sql'
end;

end if;

end if;

metadata := jsonb_build_object(
  'user_id',
  new.id,
  'user_name',
  new.name,
  'actor_id',
  actor,
  'actor_name',
  actor_name,
  'source',
  origin,
  'stage',
  'profile',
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
      when tg_op = 'INSERT' then 'User created'
      else 'User updated'
    end,
    case
      when tg_op = 'INSERT' then 'USER_CREATED' :: public.system_log_type_enum
      else 'USER_UPDATED' :: public.system_log_type_enum
    end,
    metadata
  );

if tg_op = 'UPDATE'
and old.status = 'ACTIVE'
and new.status = 'INACTIVE' then
insert into
  public.system_log(title, type, metadata)
values
  ('User disabled', 'USER_DISABLED', metadata);

end if;

return null;

end $$;

create trigger audit_user_profile
after
insert
  or
update
  on public."user" for each row execute function private.audit_user_profile();

revoke all on function private.audit_user_profile()
from public, anon, authenticated, service_role;
