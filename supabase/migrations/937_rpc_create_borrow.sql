-- Add a batch of available devices to one source and receiving bundle pair atomically.
create function public.create_borrow (
  p_actor text,
  p_devices text[],
  p_receiving uuid,
  p_id uuid,
  p_source uuid default null
) returns uuid language plpgsql security definer
set
  search_path = '' as $$
declare
  previous jsonb;
  prior_devices text[];
  selected_devices text[];
  prior_count integer;
  prior_source text;
  prior_receiving text;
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

  select
    array_agg(log.metadata->>'device_id' order by log.metadata->>'device_id'),
    count(*),
    min(log.metadata->>'source_bundle_id'),
    min(log.metadata->>'receiving_bundle_id')
  into prior_devices, prior_count, prior_source, prior_receiving
  from public.system_log log
  where log.type = 'BORROW_CREATED'
    and log.metadata->>'operation_id' = p_id::text;
  if prior_devices is not null then
    if prior_count <> cardinality(prior_devices)
      or prior_source is distinct from p_source::text
      or prior_receiving is distinct from p_receiving::text
      or prior_devices <> selected_devices
      or exists (
        select 1
        from public.system_log log
        where log.type = 'BORROW_CREATED'
          and log.metadata->>'operation_id' = p_id::text
          and (
            log.metadata->>'source_bundle_id' is distinct from p_source::text
            or log.metadata->>'receiving_bundle_id' is distinct from p_receiving::text
          )
      ) then
      raise exception 'This request already created another borrow.' using errcode = '22023';
    end if;
    return p_id;
  end if;

  previous := private.set_audit_context(p_actor, p_id, 'borrow-management');
  insert into public.device_borrow (source_bundle_id, receiving_bundle_id, request_id, device_id)
    select p_source, p_receiving, p_id, device_id
    from unnest(selected_devices) as devices(device_id);
  perform private.restore_audit_context(previous);
  return p_id;
end $$;

revoke all on function public.create_borrow (text, text[], uuid, uuid, uuid)
from
  public,
  anon,
  authenticated;

grant
execute on function public.create_borrow (text, text[], uuid, uuid, uuid) to service_role;
