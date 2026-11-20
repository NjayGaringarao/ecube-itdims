-- Establish verified manager or system attribution for trusted RPC writes.
create function private.set_audit_context(p_actor text, p_operation uuid, p_source text) returns jsonb language plpgsql security definer
set
  search_path = '' as $$ declare previous jsonb;

begin if p_source = 'me' then
 perform id from public."user" where id=p_actor and status='ACTIVE' for share;
 if not found then raise exception 'Active profile required' using errcode='42501'; end if;
elsif p_source in (
  'users-management',
  'devices-management',
  'bundles-management',
  'borrow-management',
  'deployment-management'
) then if p_actor is null then raise exception 'Verified manager required' using errcode = '42501';

end if;

perform private.assert_user_manager(p_actor);

elsif p_source not in ('provisioning', 'devices-bootstrap', 'bundles-bootstrap', 'deployment-bootstrap')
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

end $$;

revoke all on function private.set_audit_context(text, uuid, text)
from
  public,
  anon,
  authenticated,
  service_role;