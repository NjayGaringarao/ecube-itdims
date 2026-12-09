-- Restore nested context or remove it, so later writes cannot inherit attribution.
create function private.restore_audit_context(p_previous jsonb) returns void language plpgsql security definer
set
  search_path = '' as $$ begin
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
    actor_name,
    operation_id,
    source,
    reason
  )
values
  (
    txid_current(),
    pg_backend_pid(),
    p_previous ->> 'actor_id',
    p_previous ->> 'actor_name',
    (p_previous ->> 'operation_id') :: uuid,
    p_previous ->> 'source',
    p_previous ->> 'reason'
  );

end if;

end $$;

revoke all on function private.restore_audit_context(jsonb)
from public, anon, authenticated, service_role;
