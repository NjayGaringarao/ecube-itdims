-- Export a bounded manager-visible bundle snapshot using the Bundles workspace filters and official assignments.
create function public.export_bundles(
  p_actor text,
  p_query text default '',
  p_filter text default 'all',
  p_limit integer default 10001
) returns jsonb language plpgsql security definer
set search_path = '' as $$
begin
  perform private.assert_user_manager(p_actor);

  if p_query is null
    or length(p_query) > 120
    or p_filter is null
    or p_filter not in ('all', 'deployed', 'undeployed')
    or p_limit is null
    or p_limit not between 1 and 10001 then
    raise exception 'Invalid bundle export filters' using errcode = '22023';
  end if;

  return coalesce((
    with matches as materialized (
      select b.id, b.name
      from public.bundle b
      where (
        p_filter = 'all'
        or (p_filter = 'deployed' and b.deployment_id is not null)
        or (p_filter = 'undeployed' and b.deployment_id is null)
      )
      and (
        btrim(p_query) = ''
        or strpos(lower(b.name), lower(btrim(p_query))) > 0
        or exists (
          select 1
          from public.user_bundle membership
          join public."user" u on u.id = membership.user_id
          join auth.users account on account.id = u.auth_id
          where membership.bundle_id = b.id
            and strpos(
              lower(u.name || ' ' || split_part(account.email, '@', 1)),
              lower(btrim(p_query))
            ) > 0
        )
        or exists (
          select 1
          from public.device d
          where d.bundle_id = b.id
            and strpos(
              lower(concat_ws(' ', d.id, d.brand, d.model, d.serial_no)),
              lower(btrim(p_query))
            ) > 0
        )
      )
      order by lower(b.name), b.name, b.id
      limit p_limit
    )
    select jsonb_agg(
      jsonb_build_object(
        'id', matched.id,
        'name', matched.name,
        'users', (
          select coalesce(
            jsonb_agg(
              jsonb_build_object('id', u.id, 'name', u.name)
              order by u.id
            ),
            '[]'::jsonb
          )
          from public.user_bundle membership
          join public."user" u on u.id = membership.user_id
          where membership.bundle_id = matched.id
        ),
        'devices', (
          select coalesce(
            jsonb_agg(
              jsonb_build_object('id', d.id, 'type', d.type)
              order by d.type, d.id
            ),
            '[]'::jsonb
          )
          from public.device d
          where d.bundle_id = matched.id
        )
      )
      order by lower(matched.name), matched.name, matched.id
    )
    from matches matched
  ), '[]'::jsonb);
end $$;

revoke all on function public.export_bundles(text, text, text, integer)
from public, anon, authenticated;

grant execute on function public.export_bundles(text, text, text, integer)
to service_role;
