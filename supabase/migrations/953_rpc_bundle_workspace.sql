-- Read a consistent inventory relationship snapshot for authorized workspaces and pickers.
create or replace function public.bundle_workspace(
    p_actor text,
    p_query text default null,
    p_filter text default 'all',
    p_after uuid default null,
    p_selected uuid default null,
    p_limit integer default null
) returns jsonb language plpgsql security definer
set
    search_path = '' as $$ begin perform private.assert_user_manager(p_actor);

if p_limit is not null
and (
    p_limit < 1
    or p_limit > 101
) then raise exception 'Invalid page size' using errcode = '22023';

end if;

if p_filter not in ('all', 'deployed', 'undeployed')
or length(coalesce(p_query, '')) > 120 then raise exception 'Invalid filters' using errcode = '22023';

end if;

return (
    with matches as materialized (
        select
            b.*
        from
            public.bundle b
        where
            (
                p_after is null
                or b.id > p_after
            )
            and (
                p_filter = 'all'
                or (
                    p_filter = 'deployed'
                    and b.deployment_id is not null
                )
                or (
                    p_filter = 'undeployed'
                    and b.deployment_id is null
                )
            )
            and (
                coalesce(btrim(p_query), '') = ''
                or strpos(lower(b.name), lower(btrim(p_query))) > 0
                or exists(
                    select
                        1
                    from
                        public.user_bundle m
                        join public."user" u on u.id = m.user_id
                        join auth.users a on a.id = u.auth_id
                    where
                        m.bundle_id = b.id
                        and strpos(
                            lower(u.name || ' ' || split_part(a.email, '@', 1)),
                            lower(btrim(p_query))
                        ) > 0
                )
                or exists(
                    select
                        1
                    from
                        public.device d
                    where
                        d.bundle_id = b.id
                        and strpos(
                            lower(concat_ws(' ', d.id, d.brand, d.model, d.serial_no)),
                            lower(btrim(p_query))
                        ) > 0
                )
            )
        order by
            b.id
        limit
            p_limit
    )
    select
        jsonb_build_object(
            'pageIds',
            coalesce(
                (
                    select
                        jsonb_agg(
                            id
                            order by
                                id
                        )
                    from
                        matches
                ),
                '[]' :: jsonb
            ),
            'users',
            coalesce(
                (
                    select
                        jsonb_agg(
                            jsonb_build_object(
                                'id',
                                u.id,
                                'name',
                                u.name,
                                'role',
                                u.role,
                                'status',
                                u.status,
                                'username',
                                split_part(a.email, '@', 1)
                            )
                            order by
                                u.id
                        )
                    from
                        public."user" u
                        join auth.users a on a.id = u.auth_id
                ),
                '[]' :: jsonb
            ),
            'devices',
            coalesce(
                (
                    select
                        jsonb_agg(
                            to_jsonb(d) || jsonb_build_object('active_borrow', case when x.id is not null then
                              jsonb_build_object(
                                'receiving_bundle_id', pair.receiving_bundle_id,
                                'receiving_bundle_name', receiver.name,
                                'source_bundle_name', source.name
                              )
                            end)
                            order by d.id
                        )
                    from public.device d
                    left join public.device_borrow x on x.device_id = d.id and x.resolved_at is null
                    left join public.borrow pair on pair.id = x.borrow_id
                    left join public.bundle receiver on receiver.id = pair.receiving_bundle_id
                    left join public.bundle source on source.id = pair.source_bundle_id
                ),
                '[]' :: jsonb
            ),
            'bundles',
            coalesce(
                (
                    select
                        jsonb_agg(
                            b
                            order by
                                b.id
                        )
                    from
                        public.bundle b
                    where
                        b.id in(
                            select
                                id
                            from
                                matches
                        )
                        or b.id = p_selected
                ),
                '[]' :: jsonb
            ),
            'userBundles',
            coalesce(
                (
                    select
                        jsonb_agg(
                            m
                            order by
                                m.id
                        )
                    from
                        public.user_bundle m
                ),
                '[]' :: jsonb
            ),
            'rooms',
            coalesce(
                (
                    select
                        jsonb_agg(
                            r
                            order by
                                r.name,
                                r.id
                        )
                    from
                        public.room r
                ),
                '[]' :: jsonb
            ),
            'deployments',
            coalesce(
                (
                    select
                        jsonb_agg(
                            d
                            order by
                                d.id
                        )
                    from
                        public.deployment d
                ),
                '[]' :: jsonb
            )
        )
);

end $$;

revoke all on function public.bundle_workspace(text, text, text, uuid, uuid, integer)
from
    public,
    anon,
    authenticated;

grant execute on function public.bundle_workspace(text, text, text, uuid, uuid, integer) to service_role;