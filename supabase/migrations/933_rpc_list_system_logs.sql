-- Read manager-visible audit history with literal search and precise chronological cursors.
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

revoke all on function public.list_system_logs(text,public.system_log_type_enum[],text,timestamptz,uuid,integer) from public,anon;
grant execute on function public.list_system_logs(text,public.system_log_type_enum[],text,timestamptz,uuid,integer) to authenticated;
