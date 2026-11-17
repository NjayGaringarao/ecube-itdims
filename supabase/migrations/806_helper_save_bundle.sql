-- Apply validated bundle content changes within the caller's authorized transaction.
create function private.save_bundle(
    p_id uuid,
    p_name text,
    p_users text [],
    p_devices text []
) returns void language plpgsql
set
    search_path = '' as $ $ begin if p_name is null
    or btrim(p_name) = ''
    or length(p_name) > 120
    or p_users is null
    or p_devices is null
    or array_position(p_users, null) is not null
    or array_position(p_devices, null) is not null then raise exception 'Invalid bundle values' using errcode = '22023';

end if;

perform id
from
    public.device
where
    bundle_id = p_id
    or id = any(p_devices)
order by
    id for
update
;

if exists(
    select
        1
    from
        unnest(p_devices) x
    where
        not exists(
            select
                1
            from
                public.device d
            where
                d.id = x
                and (
                    d.bundle_id is null
                    or d.bundle_id = p_id
                )
        )
) then raise exception 'Device missing or assigned elsewhere' using errcode = '40001';

end if;

if exists(
    select
        1
    from
        unnest(p_users) x
    where
        not exists(
            select
                1
            from
                public."user" u
            where
                u.id = x
        )
) then raise exception 'User missing' using errcode = '40001';

end if;

update
    public.bundle
set
    name = btrim(p_name)
where
    id = p_id
    and name is distinct
from
    btrim(p_name);

delete from
    public.user_bundle
where
    bundle_id = p_id
    and not(user_id = any(p_users));

insert into
    public.user_bundle(user_id, bundle_id)
select
    distinct x,
    p_id
from
    unnest(p_users) x
where
    not exists(
        select
            1
        from
            public.user_bundle m
        where
            m.user_id = x
            and m.bundle_id = p_id
    ) on conflict(user_id, bundle_id) do nothing;

update
    public.device
set
    bundle_id = null
where
    bundle_id = p_id
    and not(id = any(p_devices));

update
    public.device
set
    bundle_id = p_id
where
    id = any(p_devices)
    and bundle_id is distinct
from
    p_id;

end $ $;

revoke all on function private.save_bundle(uuid, text, text [], text [])
from
    public,
    anon,
    authenticated,
    service_role;