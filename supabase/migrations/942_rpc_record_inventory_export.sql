-- Record a manager-authorized device or bundle CSV export after generation.
create function public.record_inventory_export(
  p_entity text,
  p_record_count integer,
  p_search_applied boolean,
  p_filters jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor text;
  actor_name text;
  event_type public.system_log_type_enum;
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  actor := private.actor_id();
  if actor is null then
    raise exception 'Active manager required' using errcode = '42501';
  end if;

  if p_entity is null
    or p_entity not in ('devices', 'bundles')
    or p_record_count is null or p_record_count not between 0 and 10000
    or p_search_applied is null
    or p_filters is null
    or jsonb_typeof(p_filters) <> 'object' then
    raise exception 'Invalid inventory export details' using errcode = '22023';
  end if;

  if p_entity = 'devices' then
    if not (p_filters ?& array['type', 'status', 'availability'])
      or p_filters - array['type', 'status', 'availability'] <> '{}'::jsonb
      or jsonb_typeof(p_filters->'type') <> 'string'
      or jsonb_typeof(p_filters->'status') <> 'string'
      or jsonb_typeof(p_filters->'availability') <> 'string'
      or (
        p_filters->>'type' <> 'all'
        and not exists (
          select 1
          from unnest(enum_range(null::public.device_type_enum)) as allowed(value)
          where allowed.value::text = p_filters->>'type'
        )
      )
      or (
        p_filters->>'status' <> 'all'
        and not exists (
          select 1
          from unnest(enum_range(null::public.device_status_enum)) as allowed(value)
          where allowed.value::text = p_filters->>'status'
        )
      )
      or p_filters->>'availability' not in ('all', 'available', 'in-use') then
      raise exception 'Invalid device export filters' using errcode = '22023';
    end if;
    event_type := 'DEVICES_EXPORTED';
  else
    if not (p_filters ?& array['deploymentFilter'])
      or p_filters - array['deploymentFilter'] <> '{}'::jsonb
      or jsonb_typeof(p_filters->'deploymentFilter') <> 'string'
      or p_filters->>'deploymentFilter' not in ('all', 'deployed', 'undeployed') then
      raise exception 'Invalid bundle export filters' using errcode = '22023';
    end if;
    event_type := 'BUNDLES_EXPORTED';
  end if;

  select u.name into strict actor_name
  from public."user" u
  where u.id = actor;

  insert into public.system_log(title, type, metadata)
  values (
    case p_entity
      when 'devices' then 'Devices exported'
      else 'Bundles exported'
    end,
    event_type,
    jsonb_build_object(
      'actor_id', actor,
      'actor_name', actor_name,
      'source', p_entity || '-export',
      'operation_id', pg_catalog.gen_random_uuid(),
      'entity', p_entity,
      'record_count', p_record_count,
      'search_applied', p_search_applied,
      'filters', p_filters
    )
  );
end $$;

revoke all on function public.record_inventory_export(text, integer, boolean, jsonb)
from public, anon, service_role;
grant execute on function public.record_inventory_export(text, integer, boolean, jsonb)
to authenticated;
