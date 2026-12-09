-- Delete one active borrow and record its return in the same transaction.
create function public.resolve_borrow(p_actor text, p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
  active_row public.device_borrow;
begin
  perform pg_advisory_xact_lock(724061);
  perform private.assert_user_manager(p_actor);
  select * into active_row
  from public.device_borrow
  where id = p_id
  for update;
  if not found then
    raise exception 'This borrow no longer exists.' using errcode = 'P0002';
  end if;

  previous := private.set_audit_context(p_actor, gen_random_uuid(), 'borrow-management');
  delete from public.device_borrow where id = p_id;
  perform private.restore_audit_context(previous);
  return p_id;
end $$;

revoke all on function public.resolve_borrow(text, uuid) from public, anon, authenticated;
grant execute on function public.resolve_borrow(text, uuid) to service_role;
