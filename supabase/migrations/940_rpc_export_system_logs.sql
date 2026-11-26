-- Export a bounded manager-visible audit history with the same literal filters as the System Logs workspace.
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

revoke all on function public.export_system_logs(text,public.system_log_type_enum[],text,timestamptz,timestamptz,integer) from public,anon;
grant execute on function public.export_system_logs(text,public.system_log_type_enum[],text,timestamptz,timestamptz,integer) to authenticated;
