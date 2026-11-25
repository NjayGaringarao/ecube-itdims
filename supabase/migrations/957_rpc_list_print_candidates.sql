-- Return all matching print candidates by default, in stable newest-first order.
create function public.list_print_candidates(
  p_actor text,
  p_query text default '',
  p_offset integer default 0,
  p_limit integer default null
) returns jsonb language plpgsql security definer
set search_path = '' as $$
begin
  perform private.assert_user_manager(p_actor);

  if p_query is null or length(p_query) > 120
    or p_offset is null or p_offset < 0
    or (p_limit is not null and p_limit not between 1 and 101) then
    raise exception 'Invalid print candidate search' using errcode = '22023';
  end if;

  return (
    with candidate_rows as materialized (
      select
        q.device_id,
        q.added_by,
        added.name as added_by_name,
        q.created_at,
        q.updated_at,
        private.sticker_label(q.device_id, q.copies) as label
      from public.sticker_print_candidate q
      join public."user" added on added.id = q.added_by
    ),
    matches as materialized (
      select *
      from candidate_rows item
      where btrim(p_query) = ''
        or strpos(
          lower(concat_ws(
            ' ',
            item.device_id,
            item.label ->> 'brand',
            item.label ->> 'model',
            item.label ->> 'bundle_name',
            item.label ->> 'user_label',
            item.label ->> 'user_names'
          )),
          lower(btrim(p_query))
        ) > 0
    ),
    page_rows as (
      select item.*
      from matches item
      order by item.created_at desc, item.device_id
      offset p_offset
      limit p_limit
    )
    select jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(
          row.label || jsonb_build_object(
            'added_by', row.added_by,
            'added_by_name', row.added_by_name,
            'created_at', row.created_at,
            'updated_at', row.updated_at
          ) order by row.created_at desc, row.device_id
        )
        from page_rows row
      ), '[]'::jsonb),
      'matching', (select count(*) from matches),
      'total', (select count(*) from candidate_rows),
      'next', case
        when (select count(*) from matches) > p_offset + p_limit
        then p_offset + p_limit
        else null
      end
    )
  );
end $$;

revoke all on function public.list_print_candidates(
  text, text, integer, integer
) from public, anon, authenticated;

grant execute on function public.list_print_candidates(
  text, text, integer, integer
) to service_role;
