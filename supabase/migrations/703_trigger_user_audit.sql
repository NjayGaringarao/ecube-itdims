-- Audit public user changes atomically, using session identity or protected RPC context.
-- Entries are private, keyed to one transaction/connection, and restored after each RPC.
create table private.user_audit_context (
  transaction_id bigint not null,
  backend_id integer not null,
  actor_id text,
  operation_id uuid,
  source text not null,
  primary key (transaction_id, backend_id)
);

revoke all on private.user_audit_context
from
  public,
  anon,
  authenticated,
  service_role;

-- Only trusted service RPCs can establish human or system attribution.
create function private.set_user_audit_context(p_actor text, p_operation uuid, p_source text) returns jsonb language plpgsql security definer
set
  search_path = '' as $ $ declare previous jsonb;

begin if p_source = 'users-management' then if p_actor is null then raise exception 'Verified manager required';

end if;

perform private.assert_user_manager(p_actor);

elsif p_source not in ('bootstrap', 'bulk-provision')
or p_actor is not null then raise exception 'Invalid system audit attribution';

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

-- Restore nested context or remove it, so later writes cannot inherit attribution.
create function private.restore_user_audit_context(p_previous jsonb) returns void language plpgsql security definer
set
  search_path = '' as $ $ begin
delete from
  private.user_audit_context
where
  transaction_id = txid_current()
  and backend_id = pg_backend_pid();

if p_previous is not null then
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
    p_previous ->> 'actor_id',
    (p_previous ->> 'operation_id') :: uuid,
    p_previous ->> 'source'
  );

end if;

end $ $;

-- Whitelist profile fields; credentials and Auth metadata never enter these events.
create function private.audit_user_profile() returns trigger language plpgsql security definer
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
  id into actor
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

if origin is null then origin := case
  when request_role = 'service_role' then 'service-role'
  else 'manual-sql'
end;

end if;

end if;

metadata := jsonb_build_object(
  'user_id',
  new.id,
  'actor_id',
  actor,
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

end $ $;

create trigger audit_user_profile
after
insert
  or
update
  on public."user" for each row execute function private.audit_user_profile();

revoke all on function private.set_user_audit_context(text, uuid, text),
private.restore_user_audit_context(jsonb),
private.audit_user_profile()
from
  public,
  anon,
  authenticated,
  service_role;

grant execute on function private.set_user_audit_context(text, uuid, text),
private.restore_user_audit_context(jsonb) to service_role;