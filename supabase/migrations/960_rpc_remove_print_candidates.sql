-- Remove requested devices from the print candidates list.
create function public.remove_print_candidates(p_actor text, p_devices text[])
returns text[] language plpgsql security definer
set search_path = '' as $$
declare
  requested text[];
  removed text[];
begin
  perform pg_advisory_xact_lock(724063);
  perform private.assert_user_manager(p_actor);

  select array_agg(distinct id order by id) into requested
  from unnest(p_devices) as input(id);

  if requested is null or cardinality(requested) not between 1 and 250
    or cardinality(requested) <> cardinality(p_devices)
    or array_position(requested, null) is not null
    or exists (select 1 from unnest(requested) id where id <> btrim(id) or id = '') then
    raise exception 'Select distinct print candidates' using errcode = '22023';
  end if;

  with deleted as (
    delete from public.sticker_print_candidate
    where device_id = any(requested)
    returning device_id
  )
  select array_agg(device_id order by device_id) into removed from deleted;

  return coalesce(removed, array[]::text[]);
end $$;

revoke all on function public.remove_print_candidates(text, text[])
from public, anon, authenticated;

grant execute on function public.remove_print_candidates(text, text[])
to service_role;
