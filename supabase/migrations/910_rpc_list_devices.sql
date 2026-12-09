-- Literal substring search avoids PostgREST filter interpolation; ID provides a stable cursor. Active borrows count as in use.
create function public.list_devices(
  p_query text default '',
  p_type public.device_type_enum default null,
  p_status public.device_status_enum default null,
  p_availability text default 'all',
  p_after text default null,
  p_limit integer default 26
) returns table(
  id text,
  type public.device_type_enum,
  brand text,
  model text,
  serial_no text,
  remarks text,
  condition public.device_condition_enum,
  status public.device_status_enum,
  bundle_id uuid,
  bundle_name text
) language plpgsql stable security invoker
set
  search_path = '' as $$ begin if not private.can_manage_users() then raise exception 'Management access required' using errcode = '42501';

end if;

if p_query is null
or length(p_query) > 120
or p_limit is null
or p_limit not between 1
and 100
or p_availability is null
or p_availability not in ('all', 'available', 'in-use')
or length(p_after) > 120 then raise exception 'Invalid filters' using errcode = '22023';

end if;

return query
select
  d.id,
  d.type,
  d.brand,
  d.model,
  d.serial_no,
  d.remarks,
  d.condition,
  d.status,
  d.bundle_id,
  b.name
from
  public.device d
  left join public.bundle b on b.id = d.bundle_id
  left join public.device_borrow x on x.device_id = d.id
where
  (
    p_after is null
    or d.id > p_after
  )
  and (
    p_type is null
    or d.type = p_type
  )
  and (
    p_status is null
    or d.status = p_status
  )
  and (
    p_availability = 'all'
    or (
      p_availability = 'available'
      and d.bundle_id is null and x.id is null and d.status = 'INVENTORY'
    )
    or (
      p_availability = 'in-use'
      and (d.bundle_id is not null or x.id is not null)
    )
  )
  and strpos(
    lower(
      concat_ws(
        ' ',
        d.id,
        d.type :: text,
        d.brand,
        d.model,
        d.serial_no
      )
    ),
    lower(btrim(p_query))
  ) > 0
order by
  d.id
limit
  p_limit;

end $$;

revoke all on function public.list_devices(
  text,
  public.device_type_enum,
  public.device_status_enum,
  text,
  text,
  integer
)
from
  public,
  anon;

grant execute on function public.list_devices(
  text,
  public.device_type_enum,
  public.device_status_enum,
  text,
  text,
  integer
) to authenticated;