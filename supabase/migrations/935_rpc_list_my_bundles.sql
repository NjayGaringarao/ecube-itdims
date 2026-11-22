-- Project official on-site devices and temporary use through the existing membership boundary.
create function public.list_my_bundles (
  p_after uuid default null,
  p_limit integer default 26
) returns table (
  id uuid,
  name text,
  devices jsonb,
  borrowed_in jsonb,
  borrowed_out jsonb,
  deployment jsonb
) language plpgsql stable security definer
set
  search_path = '' as $$
declare actor text;
begin
  actor := private.actor_id();
  if actor is null then
    raise exception 'Active account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Invalid page size' using errcode = '22023';
  end if;

  return query
  select b.id, b.name, present.devices, incoming.devices, outgoing.devices,
    case when p.id is null then null else jsonb_build_object(
      'id', p.id, 'name', p.name, 'type', p.type, 'room_name', r.name,
      'coordinate_x', p.coordinate_x, 'coordinate_y', p.coordinate_y
    ) end
  from public.user_bundle membership
  join public.bundle b on b.id = membership.bundle_id
  left join public.deployment p on p.id = b.deployment_id
  left join public.room r on r.id = p.room_id
  cross join lateral (
    select coalesce(jsonb_agg(private.dashboard_device(d) order by d.id), '[]'::jsonb) devices
    from public.device d
    where d.bundle_id = b.id
      and not exists (select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null)
  ) present
  cross join lateral (
    select coalesce(jsonb_agg(
      jsonb_build_object('device', private.dashboard_device(d), 'counterpart', source.name)
      order by d.id
    ), '[]'::jsonb) devices
    from public.device_borrow x
    join public.borrow pair on pair.id = x.borrow_id
    join public.device d on d.id = x.device_id
    left join public.bundle source on source.id = pair.source_bundle_id
    where pair.receiving_bundle_id = b.id and x.resolved_at is null
  ) incoming
  cross join lateral (
    select coalesce(jsonb_agg(
      jsonb_build_object('device', private.dashboard_device(d), 'counterpart', receiver.name)
      order by d.id
    ), '[]'::jsonb) devices
    from public.device_borrow x
    join public.borrow pair on pair.id = x.borrow_id
    join public.device d on d.id = x.device_id
    join public.bundle receiver on receiver.id = pair.receiving_bundle_id
    where pair.source_bundle_id = b.id and x.resolved_at is null
  ) outgoing
  where membership.user_id = actor and (p_after is null or b.id > p_after)
  order by b.id limit p_limit;
end $$;

revoke all on function public.list_my_bundles (uuid, integer)
from
  public,
  anon;

grant
execute on function public.list_my_bundles (uuid, integer) to authenticated;
