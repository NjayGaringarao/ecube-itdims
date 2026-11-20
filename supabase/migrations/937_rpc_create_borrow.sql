-- Create an authorized borrow using the device's reviewed official allocation.
create function public.create_borrow(
  p_actor text, p_device text, p_source uuid, p_receiving uuid, p_reason text, p_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
  borrow public.device_borrow;
begin
  perform pg_advisory_xact_lock(724061);
  perform private.assert_user_manager(p_actor);

  select * into borrow from public.device_borrow where id = p_id;
  if found then
    if (borrow.device_id, borrow.source_bundle_id, borrow.receiving_bundle_id, borrow.reason)
      is distinct from (p_device, p_source, p_receiving, btrim(p_reason)) then
      raise exception 'This request already created another borrow.' using errcode = '22023';
    end if;
    return borrow.id;
  end if;

  previous := private.set_audit_context(p_actor, gen_random_uuid(), 'borrow-management');
  insert into public.device_borrow (id, device_id, source_bundle_id, receiving_bundle_id, reason)
    values (p_id, p_device, p_source, p_receiving, btrim(p_reason))
    returning * into borrow;
  perform private.restore_audit_context(previous);
  return borrow.id;
end $$;

revoke all on function public.create_borrow(text, text, uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.create_borrow(text, text, uuid, uuid, text, uuid) to service_role;
