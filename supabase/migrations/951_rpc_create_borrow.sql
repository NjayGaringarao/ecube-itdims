-- Add a batch of available devices to one source and receiving bundle pair atomically.
drop function public.create_borrow(text, text, uuid, uuid, text, uuid);

create function public.create_borrow(
  p_actor text, p_devices text[], p_source uuid, p_receiving uuid, p_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
  pair_id uuid;
  prior_devices text[];
  selected_devices text[];
  prior_pair public.borrow;
begin
  perform pg_advisory_xact_lock(724061);
  perform private.assert_user_manager(p_actor);

  select array_agg(distinct device_id order by device_id) into selected_devices
  from unnest(p_devices) as devices(device_id);
  if p_id is null or p_receiving is null or p_receiving = p_source
    or selected_devices is null or cardinality(selected_devices) <> cardinality(p_devices)
    or array_position(selected_devices, null) is not null then
    raise exception 'Select distinct devices and a different receiving bundle.' using errcode = '22023';
  end if;

  select array_agg(x.device_id order by x.device_id) into prior_devices
  from public.device_borrow x where x.request_id = p_id;
  if prior_devices is not null then
    select b.* into strict prior_pair
    from public.borrow b where b.id = (
      select x.borrow_id from public.device_borrow x where x.request_id = p_id limit 1
    );
    if prior_pair.source_bundle_id is distinct from p_source
      or prior_pair.receiving_bundle_id <> p_receiving or prior_devices <> selected_devices then
      raise exception 'This request already created another borrow.' using errcode = '22023';
    end if;
    return prior_pair.id;
  end if;

  select b.id into pair_id from public.borrow b
  where b.source_bundle_id is not distinct from p_source and b.receiving_bundle_id = p_receiving;
  if pair_id is null then
    insert into public.borrow (source_bundle_id, receiving_bundle_id) values (p_source, p_receiving)
    returning id into pair_id;
  end if;

  previous := private.set_audit_context(p_actor, p_id, 'borrow-management');
  insert into public.device_borrow (borrow_id, request_id, device_id)
    select pair_id, p_id, device_id from unnest(selected_devices) as devices(device_id);
  perform private.restore_audit_context(previous);
  return pair_id;
end $$;

revoke all on function public.create_borrow(text, text[], uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_borrow(text, text[], uuid, uuid, uuid) to service_role;
