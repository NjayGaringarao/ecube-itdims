-- Read eligible devices for a bundle or unallocated inventory.
create function public.list_borrowable_devices(p_source uuid default null) returns jsonb language plpgsql stable security invoker
set
  search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;

  return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'type', d.type, 'brand', d.brand, 'model', d.model, 'serial_no', d.serial_no,
        'bundle_id', d.bundle_id, 'bundle_name', b.name
      ) order by d.id)
      from public.device d
      left join public.bundle b on b.id = d.bundle_id
      where d.status = 'INVENTORY'
        and not exists (select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null)
        and d.bundle_id is not distinct from p_source
  ), '[]'::jsonb);
end $$;

revoke all on function public.list_borrowable_devices(uuid) from public, anon;
grant execute on function public.list_borrowable_devices(uuid) to authenticated;
