-- Expose only bundles linked to the active session, with their devices and deployment projection.
-- Definer access is scoped by USER_BUNDLE; direct management-table RLS remains unchanged.
create function public.list_my_bundles(p_after uuid default null, p_limit integer default 26)
returns table(id uuid, name text, devices jsonb, deployment jsonb)
language plpgsql stable security definer set search_path = '' as $$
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
  select b.id, b.name,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',d.id,'type',d.type,'brand',d.brand,'model',d.model,
        'serial_no',d.serial_no,'condition',d.condition,'status',d.status
      ) order by d.id) from public.device d where d.bundle_id=b.id
    ), '[]'::jsonb),
    case when p.id is null then null else jsonb_build_object(
      'id',p.id,'name',p.name,'type',p.type,'room_name',r.name,
      'coordinate_x',p.coordinate_x,'coordinate_y',p.coordinate_y
    ) end
  from public.user_bundle membership
  join public.bundle b on b.id=membership.bundle_id
  left join public.deployment p on p.id=b.deployment_id
  left join public.room r on r.id=p.room_id
  where membership.user_id=actor and (p_after is null or b.id>p_after)
  order by b.id limit p_limit;
end $$;
revoke all on function public.list_my_bundles(uuid,integer) from public,anon;
grant execute on function public.list_my_bundles(uuid,integer) to authenticated;
