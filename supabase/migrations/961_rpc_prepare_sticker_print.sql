-- Read the queued labels and row versions for a print batch.
create function public.prepare_sticker_print(p_actor text)
returns jsonb language plpgsql security definer
set search_path = '' as $$
declare
  items jsonb;
begin
  perform private.assert_user_manager(p_actor);

  select jsonb_agg(
    private.sticker_label(q.device_id, q.copies) || jsonb_build_object(
      'created_at', q.created_at, 'updated_at', q.updated_at
    ) order by q.device_id
  ) into items
  from (
    select * from public.sticker_print_queue order by device_id limit 251
  ) q;

  if items is null then
    raise exception 'The sticker queue is empty' using errcode = 'P0002';
  end if;
  if jsonb_array_length(items) > 250 then
    raise exception 'Print at most 250 devices in one batch' using errcode = '22023';
  end if;

  return jsonb_build_object('id', gen_random_uuid(), 'items', items);
end $$;

revoke all on function public.prepare_sticker_print(text)
from public, anon, authenticated;
grant execute on function public.prepare_sticker_print(text) to service_role;
