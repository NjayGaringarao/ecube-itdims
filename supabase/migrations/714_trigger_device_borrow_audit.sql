-- Record borrow creation and first return within the mutation transaction.
create function private.audit_device_borrow() returns trigger
language plpgsql security definer set search_path = '' as $$
declare context private.user_audit_context;
begin
  if tg_op = 'UPDATE' and new.resolved_at is not distinct from old.resolved_at then
    return null;
  end if;

  select * into context from private.user_audit_context
    where transaction_id = txid_current() and backend_id = pg_backend_pid();

  insert into public.system_log(title, type, metadata)
    values (
      case when tg_op = 'INSERT' then 'Borrow created' else 'Borrow returned' end,
      (case when tg_op = 'INSERT' then 'BORROW_CREATED' else 'BORROW_RESOLVED' end)::public.system_log_type_enum,
      jsonb_build_object(
        'borrow_id', new.id,
        'device_id', new.device_id,
        'source_bundle_id', new.source_bundle_id,
        'receiving_bundle_id', new.receiving_bundle_id,
        'reason', new.reason,
        'created_at', new.created_at,
        'resolved_at', new.resolved_at,
        'actor_id', context.actor_id,
        'actor_name', context.actor_name,
        'operation_id', context.operation_id,
        'source', coalesce(context.source, 'manual-sql')
      )
    );
  return null;
end $$;

create trigger audit_device_borrow after insert or update on public.device_borrow
  for each row execute function private.audit_device_borrow();

revoke all on function private.audit_device_borrow() from public, anon, authenticated, service_role;
