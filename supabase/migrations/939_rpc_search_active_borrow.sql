-- Aggregate active device rows by source and receiving bundle for the Borrow page.
create function public.search_active_borrow() returns jsonb language plpgsql stable security invoker
set
  search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;

  return coalesce((
      select jsonb_agg(jsonb_build_object(
        'group_key', coalesce(rows.source_bundle_id::text, 'inventory') || ':' || rows.receiving_bundle_id::text,
        'source_bundle_id', rows.source_bundle_id,
        'receiving_bundle_id', rows.receiving_bundle_id,
        'source', source.name,
        'receiver', receiver.name,
        'devices', rows.devices
      ) order by rows.latest asc, rows.source_bundle_id nulls first, rows.receiving_bundle_id)
      from (
        select
          x.source_bundle_id,
          x.receiving_bundle_id,
          jsonb_agg(jsonb_build_object(
            'id', d.id, 'type', d.type, 'brand', d.brand, 'model', d.model, 'serial_no', d.serial_no,
            'borrow_device_id', x.id, 'created_at', x.created_at
          ) order by d.id) devices,
          max(x.created_at) latest
        from public.device_borrow x
        join public.device d on d.id = x.device_id
        group by x.source_bundle_id, x.receiving_bundle_id
      ) rows
      left join public.bundle source on source.id = rows.source_bundle_id
      join public.bundle receiver on receiver.id = rows.receiving_bundle_id
  ), '[]'::jsonb);
end $$;

revoke all on function public.search_active_borrow() from public, anon;
grant execute on function public.search_active_borrow() to authenticated;
