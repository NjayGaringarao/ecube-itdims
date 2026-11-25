-- Search inventory for borrow origins and receiving bundles by name, bundle ID, or device ID.
create function public.search_bundles(p_query text, p_include_unallocated boolean, p_require_eligible_devices boolean)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  search text := lower(btrim(p_query));
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  if search is null or length(p_query) > 120 then
    raise exception 'Invalid inventory search' using errcode = '22023';
  end if;

  return (
    with searchable_devices as materialized (
      select d.id, d.bundle_id
      from public.device d
      where p_require_eligible_devices is false
        or (d.status = 'INVENTORY' and not exists (
          select 1 from public.device_borrow x
          where x.device_id = d.id and x.resolved_at is null
        ))
    )
    select jsonb_build_object(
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
        where (p_require_eligible_devices is false or exists (
          select 1 from searchable_devices d where d.bundle_id = b.id
        ))
        and (
          strpos(lower(b.id::text || ' ' || b.name), search) > 0
          or exists (
            select 1 from searchable_devices d
            where d.bundle_id = b.id and strpos(lower(d.id), search) > 0
          )
        )
      ), '[]'::jsonb),
      'include_unallocated', coalesce(p_include_unallocated, false) and exists (
        select 1 from searchable_devices d
        where d.bundle_id is null
          and (strpos('unallocated inventory', search) > 0 or strpos(lower(d.id), search) > 0)
      )
    )
  );
end $$;

revoke all on function public.search_bundles(text, boolean, boolean) from public, anon;
grant execute on function public.search_bundles(text, boolean, boolean) to authenticated;
