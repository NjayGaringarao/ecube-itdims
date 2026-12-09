-- Detect the protected context used to suppress per-record restore audit events.
create function private.is_application_restore_batch() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from private.user_audit_context context
    where context.transaction_id = txid_current()
      and context.backend_id = pg_backend_pid()
      and context.source = 'application-restore-batch'
  );
$$;

revoke all on function private.is_application_restore_batch()
from public, anon, authenticated, service_role;
