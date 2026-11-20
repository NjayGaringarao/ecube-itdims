-- Export a bounded manager-visible device snapshot using the Devices workspace filters and official bundle assignments.
create function public.export_devices(
  p_actor text,
  p_query text default '',
  p_type public.device_type_enum default null,
  p_status public.device_status_enum default null,
  p_availability text default 'all',
  p_limit integer default 10001
) returns jsonb language plpgsql security definer
set search_path = '' as $$
begin
  perform private.assert_user_manager(p_actor);

  if p_query is null
    or length(p_query) > 120
    or p_availability is null
    or p_availability not in ('all', 'available', 'in-use')
    or p_limit is null
    or p_limit not between 1 and 10001 then
    raise exception 'Invalid device export filters' using errcode = '22023';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', matched.id,
        'status', matched.status,
        'bundle_id', matched.bundle_id
      )
      order by matched.id
    )
    from (
      select d.id, d.status, d.bundle_id
      from public.device d
      where (p_type is null or d.type = p_type)
        and (p_status is null or d.status = p_status)
        and (
          p_availability = 'all'
          or (
            p_availability = 'available'
            and d.bundle_id is null
            and d.status = 'INVENTORY'
            and not exists (
              select 1
              from public.device_borrow borrow
              where borrow.device_id = d.id and borrow.resolved_at is null
            )
          )
          or (
            p_availability = 'in-use'
            and (
              d.bundle_id is not null
              or exists (
                select 1
                from public.device_borrow borrow
                where borrow.device_id = d.id and borrow.resolved_at is null
              )
            )
          )
        )
        and strpos(
          lower(concat_ws(' ', d.id, d.type::text, d.brand, d.model, d.serial_no)),
          lower(btrim(p_query))
        ) > 0
      order by d.id
      limit p_limit
    ) matched
  ), '[]'::jsonb);
end $$;

revoke all on function public.export_devices(
  text,
  text,
  public.device_type_enum,
  public.device_status_enum,
  text,
  integer
) from public, anon, authenticated;

grant execute on function public.export_devices(
  text,
  text,
  public.device_type_enum,
  public.device_status_enum,
  text,
  integer
) to service_role;
