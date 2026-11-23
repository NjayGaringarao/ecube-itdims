-- Audit a confirmed print batch and remove the candidate rows that match its snapshot.
create function public.confirm_sticker_print(
  p_actor text,
  p_batch uuid,
  p_items jsonb
) returns void language plpgsql security definer
set search_path = '' as $$
declare
  items jsonb;
  sticker_count integer;
  surface_count integer;
  wire_count integer;
begin
  perform pg_advisory_xact_lock(724063);
  perform private.assert_user_manager(p_actor);

  if p_batch is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid sticker print batch' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 250 then
    raise exception 'Invalid sticker print batch size' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.system_log
    where type = 'STICKER_BATCH_PRINTED'
      and metadata ->> 'batch_id' = p_batch::text
      and metadata ->> 'actor_id' = p_actor
  ) then
    return;
  end if;

  select
    jsonb_agg(jsonb_build_object(
      'device_id', item.device_id,
      'device_type', item.device_type,
      'template', item.template,
      'copies', item.copies,
      'bundle_name', item.bundle_name,
      'user_label', item.user_label
    ) order by item.device_id),
    sum(item.copies),
    coalesce(sum(item.copies) filter (where item.template = 'SURFACE'), 0),
    coalesce(sum(item.copies) filter (where item.template = 'WIRE'), 0)
  into items, sticker_count, surface_count, wire_count
  from jsonb_to_recordset(p_items) item(
    device_id text, device_type text, template text,
    copies integer, bundle_name text, user_label text
  );

  perform private.write_log(
    p_actor,
    'Sticker batch printed',
    'STICKER_BATCH_PRINTED',
    jsonb_build_object(
      'batch_id', p_batch,
      'operation_id', p_batch,
      'actor_name', (select name from public."user" where id = p_actor),
      'source', 'sticker-printing',
      'device_count', jsonb_array_length(items),
      'sticker_count', sticker_count,
      'surface_count', surface_count,
      'wire_count', wire_count,
      'items', items
    )
  );

  delete from public.sticker_print_candidate q
  using jsonb_to_recordset(p_items) item(
    device_id text, copies integer, created_at timestamptz, updated_at timestamptz
  )
  where q.device_id = item.device_id
    and q.created_at = item.created_at
    and q.updated_at = item.updated_at
    and q.copies = item.copies;
end $$;

revoke all on function public.confirm_sticker_print(text, uuid, jsonb)
from public, anon, authenticated;
grant execute on function public.confirm_sticker_print(text, uuid, jsonb) to service_role;
