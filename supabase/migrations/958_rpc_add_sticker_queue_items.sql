-- Add distinct devices to the shared sticker queue without duplicating pending work.
create function public.add_sticker_queue_items(p_actor text, p_devices text[])
returns jsonb language plpgsql security definer
set search_path = '' as $$
declare
  requested text[];
  inserted text[];
begin
  perform pg_advisory_xact_lock(724063);
  perform private.assert_user_manager(p_actor);

  select array_agg(distinct id order by id) into requested
  from unnest(p_devices) as input(id);

  if requested is null or cardinality(requested) not between 1 and 250
    or cardinality(requested) <> cardinality(p_devices)
    or array_position(requested, null) is not null
    or exists (select 1 from unnest(requested) id where id <> btrim(id) or id = '') then
    raise exception 'Select distinct valid devices' using errcode = '22023';
  end if;

  if (select count(*) from public.device d where d.id = any(requested)) <> cardinality(requested) then
    raise exception 'A selected device is unavailable' using errcode = 'P0002';
  end if;

  with added as (
    insert into public.sticker_print_queue(device_id, added_by)
    select id, p_actor from unnest(requested) as input(id)
    on conflict (device_id) do nothing
    returning device_id
  )
  select array_agg(device_id order by device_id) into inserted from added;

  return jsonb_build_object(
    'added', to_jsonb(coalesce(inserted, array[]::text[])),
    'existing', to_jsonb(array(
      select id from unnest(requested) input(id)
      where not (id = any(coalesce(inserted, array[]::text[])))
      order by id
    ))
  );
end $$;

revoke all on function public.add_sticker_queue_items(text, text[])
from public, anon, authenticated;

grant execute on function public.add_sticker_queue_items(text, text[]) to service_role;
