-- Allow absent date bounds for export audit records while preserving named arguments.
drop function public.record_system_logs_export(
  text,
  text,
  timestamptz,
  timestamptz,
  integer,
  boolean
);

create function public.record_system_logs_export(
  p_category text,
  p_sort text,
  p_record_count integer,
  p_search_applied boolean,
  p_start timestamptz default null,
  p_end timestamptz default null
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
  integer,
  boolean,
  timestamptz,
  timestamptz
) from public, anon, service_role;
grant execute on function public.record_system_logs_export(
  text,
  text,
  integer,
  boolean,
  timestamptz,
  timestamptz
) to authenticated;
