-- Replace per-event filters with typed event groups for bounded System Logs reads.
drop function public.list_system_logs(
  text,
  public.system_log_type_enum,
  text,
  timestamptz,
  uuid,
  integer
);

create function public.list_system_logs(
  p_query text default '',
  p_types public.system_log_type_enum[] default null,
  p_sort text default 'date-desc',
  p_after_at timestamptz default null,
  p_after_id uuid default null,
  p_limit integer default 26
) returns setof public.system_log
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  if p_query is null or length(p_query) > 120
    or p_sort is null or p_sort not in ('date-desc', 'date-asc')
    or p_limit is null or p_limit not between 1 and 100
    or (p_after_at is null) <> (p_after_id is null)
    or (p_after_at is not null and not isfinite(p_after_at))
    or (p_types is not null and (
      cardinality(p_types) = 0
      or array_position(p_types, null::public.system_log_type_enum) is not null
    )) then
    raise exception 'Invalid system log filters' using errcode = '22023';
  end if;

  if p_sort = 'date-desc' then
    return query
    select l.* from public.system_log l
    where (p_types is null or l.type = any(p_types))
      and (p_after_at is null or (l.created_at, l.id) < (p_after_at, p_after_id))
      and strpos(lower(concat_ws(' ', l.id::text, l.title, l.type::text,
        replace(l.type::text, '_', ' '), l.metadata::text)), lower(btrim(p_query))) > 0
    order by l.created_at desc, l.id desc limit p_limit;
  else
    return query
    select l.* from public.system_log l
    where (p_types is null or l.type = any(p_types))
      and (p_after_at is null or (l.created_at, l.id) > (p_after_at, p_after_id))
      and strpos(lower(concat_ws(' ', l.id::text, l.title, l.type::text,
        replace(l.type::text, '_', ' '), l.metadata::text)), lower(btrim(p_query))) > 0
    order by l.created_at asc, l.id asc limit p_limit;
  end if;
end $$;

revoke all on function public.list_system_logs(
  text,
  public.system_log_type_enum[],
  text,
  timestamptz,
  uuid,
  integer
) from public, anon;
grant execute on function public.list_system_logs(
  text,
  public.system_log_type_enum[],
  text,
  timestamptz,
  uuid,
  integer
) to authenticated;

-- Export all history matching the selected activity group and literal filters.
drop function public.export_system_logs(
  text,
  public.system_log_type_enum,
  text,
  timestamptz,
  timestamptz,
  integer
);

create function public.export_system_logs(
  p_query text default '',
  p_types public.system_log_type_enum[] default null,
  p_sort text default 'date-desc',
  p_start timestamptz default null,
  p_end timestamptz default null,
  p_limit integer default 10001
) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  if p_query is null or length(p_query) > 120
    or p_sort is null or p_sort not in ('date-desc', 'date-asc')
    or p_limit is null or p_limit not between 1 and 10001
    or (p_start is not null and not isfinite(p_start))
    or (p_end is not null and not isfinite(p_end))
    or (p_start is not null and p_end is not null and p_start > p_end)
    or (p_types is not null and (
      cardinality(p_types) = 0
      or array_position(p_types, null::public.system_log_type_enum) is not null
    )) then
    raise exception 'Invalid system log export filters' using errcode = '22023';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(logs) order by
      case when p_sort = 'date-desc' then logs.created_at end desc,
      case when p_sort = 'date-desc' then logs.id end desc,
      case when p_sort = 'date-asc' then logs.created_at end asc,
      case when p_sort = 'date-asc' then logs.id end asc
    )
    from (
      select l.* from public.system_log l
      where (p_types is null or l.type = any(p_types))
        and (p_start is null or l.created_at >= p_start)
        and (p_end is null or l.created_at <= p_end)
        and strpos(lower(concat_ws(' ', l.id::text, l.title, l.type::text,
          replace(l.type::text, '_', ' '), l.metadata::text)), lower(btrim(p_query))) > 0
      order by
        case when p_sort = 'date-desc' then l.created_at end desc,
        case when p_sort = 'date-desc' then l.id end desc,
        case when p_sort = 'date-asc' then l.created_at end asc,
        case when p_sort = 'date-asc' then l.id end asc
      limit p_limit
    ) logs
  ), '[]'::jsonb);
end $$;

revoke all on function public.export_system_logs(
  text,
  public.system_log_type_enum[],
  text,
  timestamptz,
  timestamptz,
  integer
) from public, anon;
grant execute on function public.export_system_logs(
  text,
  public.system_log_type_enum[],
  text,
  timestamptz,
  timestamptz,
  integer
) to authenticated;

-- Append an export audit event only after the filtered CSV has been generated.
create function public.record_system_logs_export(
  p_category text,
  p_sort text,
  p_start timestamptz,
  p_end timestamptz,
  p_record_count integer,
  p_search_applied boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor text;
  actor_name text;
begin
  if not private.can_manage_users() then
    raise exception 'Management access required' using errcode = '42501';
  end if;
  actor := private.actor_id();
  if actor is null then
    raise exception 'Active manager required' using errcode = '42501';
  end if;

  if p_category is null
    or p_category not in (
      'all', 'users', 'devices', 'borrows', 'bundles',
      'deployments', 'maintenance', 'exports'
    )
    or p_sort is null or p_sort not in ('date-desc', 'date-asc')
    or p_record_count is null or p_record_count not between 0 and 10000
    or p_search_applied is null
    or (p_start is not null and not isfinite(p_start))
    or (p_end is not null and not isfinite(p_end))
    or (p_start is not null and p_end is not null and p_start > p_end) then
    raise exception 'Invalid system log export details' using errcode = '22023';
  end if;

  select u.name into strict actor_name
  from public."user" u
  where u.id = actor;

  insert into public.system_log(title, type, metadata)
  values (
    'System logs exported',
    'SYSTEM_LOGS_EXPORTED',
    jsonb_build_object(
      'actor_id', actor,
      'actor_name', actor_name,
      'source', 'system-logs-export',
      'operation_id', pg_catalog.gen_random_uuid(),
      'category', p_category,
      'sort_order', p_sort,
      'start_at', p_start,
      'end_at', p_end,
      'record_count', p_record_count,
      'search_applied', p_search_applied
    )
  );
end $$;

revoke all on function public.record_system_logs_export(
  text,
  text,
  timestamptz,
  timestamptz,
  integer,
  boolean
) from public, anon, service_role;
grant execute on function public.record_system_logs_export(
  text,
  text,
  timestamptz,
  timestamptz,
  integer,
  boolean
) to authenticated;
