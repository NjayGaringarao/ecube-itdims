-- Read eligible devices, bundle member names, and active borrows in one snapshot.
create or replace function public.borrow_workspace() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'type', d.type, 'brand', d.brand, 'model', d.model, 'serial_no', d.serial_no,
        'bundle_id', d.bundle_id, 'bundle_name', b.name
      ) order by d.id)
      from public.device d
      left join public.bundle b on b.id = d.bundle_id
      where d.status = 'INVENTORY'
        and not exists (select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null)
    ), '[]'::jsonb),
    'bundles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'name', b.name, 'users', coalesce(members.users, '[]'::jsonb)
      ) order by b.name, b.id)
      from public.bundle b
      left join lateral (
        select jsonb_agg(jsonb_build_object('name', u.name) order by u.name, u.id) users
        from public.user_bundle membership
        join public."user" u on u.id = membership.user_id
        where membership.bundle_id = b.id
      ) members on true
    ), '[]'::jsonb),
    'active', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pair.id, 'source', source.name, 'receiver', receiver.name, 'devices', active.devices
      ) order by active.latest desc, pair.id)
      from public.borrow pair
      left join public.bundle source on source.id = pair.source_bundle_id
      join public.bundle receiver on receiver.id = pair.receiving_bundle_id
      cross join lateral (
        select jsonb_agg(jsonb_build_object(
          'id', d.id, 'type', d.type, 'brand', d.brand, 'model', d.model, 'serial_no', d.serial_no,
          'borrow_device_id', x.id, 'created_at', x.created_at
        ) order by d.id) devices, max(x.created_at) latest
        from public.device_borrow x
        join public.device d on d.id = x.device_id
        where x.borrow_id = pair.id and x.resolved_at is null
      ) active
      where active.devices is not null
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.borrow_workspace() from public, anon;
grant execute on function public.borrow_workspace() to authenticated;
