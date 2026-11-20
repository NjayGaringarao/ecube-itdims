-- Count unbundled inventory devices for active managers, excluding active borrows and including zero-count device types.
create function public.available_device_counts()
returns table(type public.device_type_enum, count bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  return query
  select kinds.value, coalesce(totals.total, 0)
  from unnest(enum_range(null::public.device_type_enum)) kinds(value)
  left join (
    select d.type, count(*) total from public.device d
    where d.bundle_id is null and d.status = 'INVENTORY'
      and not exists (select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null)
    group by d.type
  ) totals on totals.type = kinds.value
  order by kinds.value;
end $$;
revoke all on function public.available_device_counts() from public,anon;
grant execute on function public.available_device_counts() to authenticated;
