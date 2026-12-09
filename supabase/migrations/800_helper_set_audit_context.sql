-- Establish audit attribution and validate optional bundle-change reasons.
create function private.set_audit_context(
  p_actor text,
  p_operation uuid,
  p_source text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
  resolved_actor_name text;
begin
  if p_source = 'me' then
    perform id from public."user"
    where id = p_actor and status = 'ACTIVE'
    for share;
    if not found then
      raise exception 'Active profile required' using errcode = '42501';
    end if;
  elsif p_source in (
    'users-management',
    'devices-management',
    'bundles-management',
    'borrow-management',
    'deployment-management'
  ) then
    if p_actor is null then
      raise exception 'Verified manager required' using errcode = '42501';
    end if;
    perform private.assert_user_manager(p_actor);
  elsif p_source not in (
    'initial-provisioning',
    'application-restore',
    'application-restore-batch'
  ) or p_source is null or p_actor is not null then
    raise exception 'Invalid system audit attribution' using errcode = '42501';
  end if;

  if p_actor is not null then
    select name into strict resolved_actor_name
    from public."user" where id = p_actor;
  end if;

  select jsonb_build_object(
    'actor_id', context.actor_id,
    'actor_name', context.actor_name,
    'operation_id', context.operation_id,
    'source', context.source,
    'reason', context.reason
  ) into previous
  from private.user_audit_context context
  where transaction_id = txid_current()
    and backend_id = pg_backend_pid();

  insert into private.user_audit_context(
    transaction_id, backend_id, actor_id, actor_name, operation_id, source
  ) values (
    txid_current(), pg_backend_pid(), p_actor, resolved_actor_name, p_operation, p_source
  )
  on conflict (transaction_id, backend_id) do update
  set actor_id = excluded.actor_id,
      actor_name = excluded.actor_name,
      operation_id = excluded.operation_id,
      source = excluded.source;

  return previous;
end
$$;

revoke all on function private.set_audit_context(text, uuid, text)
from
  public,
  anon,
  authenticated,
  service_role;

create function private.set_audit_reason(p_reason jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  normalized text;
begin
  if jsonb_typeof(p_reason) is distinct from 'string' then
    raise exception 'A change reason is required' using errcode = '22023';
  end if;

  normalized := btrim(p_reason #>> '{}', E' \t\n\r');
  if normalized = '' or length(normalized) > 1000 then
    raise exception 'A change reason must contain 1 to 1000 characters'
      using errcode = '22023';
  end if;

  update private.user_audit_context
  set reason = normalized
  where transaction_id = txid_current()
    and backend_id = pg_backend_pid();

  if not found then
    raise exception 'Audit context required for a change reason'
      using errcode = '42501';
  end if;
end
$$;

revoke all on function private.set_audit_reason(jsonb)
from
  public,
  anon,
  authenticated,
  service_role;
