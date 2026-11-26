-- Record a completed local reconstruction backup without attributing it to a user.
create function public.record_application_backup(
  p_counts jsonb,
  p_omitted jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_counts is null
    or jsonb_typeof(p_counts) is distinct from 'object'
    or p_omitted is null
    or jsonb_typeof(p_omitted) is distinct from 'object' then
    raise exception 'Invalid application backup details' using errcode = '22023';
  end if;

  if (select count(*) from jsonb_object_keys(p_counts)) <> 4
    or p_counts - array['users', 'devices', 'bundles', 'deployments'] <> '{}'::jsonb
    or (select count(*) from jsonb_object_keys(p_omitted)) <> 5
    or p_omitted - array[
      'system_logs',
      'active_device_borrows',
      'resolved_device_borrows',
      'profile_pictures',
      'file_records'
    ] <> '{}'::jsonb then
    raise exception 'Invalid application backup details' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_each(p_counts) as item(key, value)
    where case
      when jsonb_typeof(item.value) is distinct from 'number' then true
      when item.value::text !~ '^(0|[1-9][0-9]*)$' then true
      when length(item.value::text) > 10 then true
      else item.value::text::bigint > 2147483647
    end
  ) or exists (
    select 1
    from jsonb_each(p_omitted) as item(key, value)
    where case
      when jsonb_typeof(item.value) is distinct from 'number' then true
      when item.value::text !~ '^(0|[1-9][0-9]*)$' then true
      when length(item.value::text) > 10 then true
      else item.value::text::bigint > 2147483647
    end
  ) then
    raise exception 'Invalid application backup details' using errcode = '22023';
  end if;

  insert into public.system_log(title, type, metadata)
  values (
    'Application backup created',
    'APPLICATION_BACKED_UP',
    jsonb_build_object(
      'actor_id', null,
      'actor_name', null,
      'source', 'application-backup',
      'operation_id', pg_catalog.gen_random_uuid(),
      'counts', p_counts,
      'omitted', p_omitted
    )
  );
end $$;

revoke all on function public.record_application_backup(jsonb, jsonb)
from public, anon, authenticated;
grant execute on function public.record_application_backup(jsonb, jsonb)
to service_role;
