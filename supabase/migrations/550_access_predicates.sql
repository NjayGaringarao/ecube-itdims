create function private.actor_id() returns text language sql stable security definer
set
  search_path = '' as $ $
select
  id
from
  public."user"
where
  auth_id = auth.uid()
  and status = 'ACTIVE';

$ $;

create function private.can_manage_users() returns boolean language sql stable security definer
set
  search_path = '' as $ $
select
  exists (
    select
      1
    from
      public."user"
    where
      auth_id = auth.uid()
      and status = 'ACTIVE'
      and role in ('IT', 'EXECUTIVE')
  );

$ $;

revoke all on function private.actor_id(),
private.can_manage_users()
from
  public,
  anon,
  authenticated;

grant usage on schema private to authenticated,
service_role;

grant execute on function private.actor_id(),
private.can_manage_users() to authenticated,
service_role;

create function private.assert_user_manager(p_actor text) returns void language plpgsql
set
  search_path = '' as $ $ begin perform id
from
  public."user"
where
  id = p_actor
  and status = 'ACTIVE'
  and role in ('IT', 'EXECUTIVE') for share;

if not found then raise exception 'Management access required' using errcode = '42501';

end if;

end $ $;

revoke all on function private.assert_user_manager(text)
from
  public,
  anon,
  authenticated;

grant execute on function private.assert_user_manager(text) to service_role;

-- Establish verified manager or system attribution for trusted RPC writes.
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

-- Restore nested context or remove it, so later writes cannot inherit attribution.
create function private.restore_audit_context(p_previous jsonb) returns void language plpgsql security definer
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

revoke all on function private.set_audit_context(text, uuid, text),
private.restore_audit_context(jsonb)
from
  public,
  anon,
  authenticated,
  service_role;