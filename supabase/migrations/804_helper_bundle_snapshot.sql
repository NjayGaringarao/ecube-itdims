-- Capture meaningful bundle state without timestamp-only changes.
create function private.bundle_snapshot(p_id uuid) returns jsonb language sql stable security definer
set
    search_path = '' as $$
select
    jsonb_build_object(
        'name',
        b.name,
        'deployment_id',
        b.deployment_id,
        'users',
        coalesce(
            (
                select
                    jsonb_agg(
                        jsonb_build_object(
                            'user_id',
                            u.user_id,
                            'user_name',
                            profile.name,
                            'created_at',
                            u.created_at
                        )
                        order by
                            u.user_id
                    )
                from
                    public.user_bundle u
                    join public."user" profile on profile.id = u.user_id
                where
                    u.bundle_id = b.id
            ),
            '[]' :: jsonb
        ),
        'devices',
        coalesce(
            (
                select
                    jsonb_agg(
                        d.id
                        order by
                            d.id
                    )
                from
                    public.device d
                where
                    d.bundle_id = b.id
            ),
            '[]' :: jsonb
        )
    )
from
    public.bundle b
where
    b.id = p_id;

$$;

revoke all on function private.bundle_snapshot(uuid)
from
    public,
    anon,
    authenticated,
    service_role;
