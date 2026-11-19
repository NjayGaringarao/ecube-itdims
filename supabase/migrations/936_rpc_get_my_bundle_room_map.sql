-- Include placement, bundle, and member display names in the authorized room map.
create function public.get_my_bundle_room_map(p_bundle_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor text := private.actor_id();
  snapshot jsonb;
begin
  if actor is null then
    raise exception 'Active account required' using errcode = '42501';
  end if;

  select case when chosen.id is null then null else jsonb_build_object(
    'room', jsonb_build_object('id', room.id, 'name', room.name),
    'selected', jsonb_build_object('id', chosen.id, 'x', chosen.coordinate_x, 'y', chosen.coordinate_y),
    'placements', (
      select jsonb_agg(jsonb_build_object(
        'coordinate_x', placement.coordinate_x,
        'coordinate_y', placement.coordinate_y,
        'type', placement.type,
        'label', jsonb_build_object(
          'deployment', placement.name,
          'bundle', room_bundle.name,
          'members', coalesce((
            select string_agg(member.name, ', ' order by member.name, member.id)
            from public.user_bundle room_membership
            join public."user" member on member.id = room_membership.user_id
            where room_membership.bundle_id = room_bundle.id and member.name <> ''
          ), '')
        )
      ) order by placement.coordinate_y, placement.coordinate_x)
      from public.deployment placement
      join public.bundle room_bundle on room_bundle.deployment_id = placement.id
      where placement.room_id = chosen.room_id
    )
  ) end into snapshot
  from public.user_bundle membership
  join public.bundle bundle on bundle.id = membership.bundle_id
  left join public.deployment chosen on chosen.id = bundle.deployment_id
  left join public.room room on room.id = chosen.room_id
  where membership.user_id = actor and membership.bundle_id = p_bundle_id;

  if not found then
    raise exception 'Bundle unavailable' using errcode = 'P0002';
  end if;
  return snapshot;
end $$;

revoke all on function public.get_my_bundle_room_map(uuid) from public, anon, service_role;
grant execute on function public.get_my_bundle_room_map(uuid) to authenticated;
