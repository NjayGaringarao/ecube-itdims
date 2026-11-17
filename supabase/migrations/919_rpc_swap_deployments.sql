-- Swap deployments atomically with verified attribution and stale-write protection.
create function public.swap_deployments(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
set
    search_path = '' as $ $ declare previous jsonb;

target public.bundle;

result uuid;

other public.bundle;

location public.deployment;

begin perform pg_advisory_xact_lock(724061);

perform private.assert_user_manager(p_actor);

previous := private.set_audit_context(
    p_actor,
    gen_random_uuid(),
    'deployment-management'
);

if p_values ->> 'id' = p_values ->> 'other_id' then raise exception 'Distinct bundles required' using errcode = '22023';

end if;

perform id
from
    public.bundle
where
    id in (
        (p_values ->> 'id') :: uuid,
(p_values ->> 'other_id') :: uuid
    )
order by
    id for
update
;

target := private.lock_bundle(
    (p_values ->> 'id') :: uuid,
(p_values ->> 'expected') :: timestamptz
);

other := private.lock_bundle(
    (p_values ->> 'other_id') :: uuid,
(p_values ->> 'other_expected') :: timestamptz
);

if target.deployment_id is null
or other.deployment_id is null then raise exception 'Placement changed' using errcode = '40001';

end if;

select
    * into strict location
from
    public.deployment
where
    id = target.deployment_id;

set
    constraints public.deployment_cell_unique deferred;

update
    public.deployment a
set
    room_id = b.room_id,
    coordinate_x = b.coordinate_x,
    coordinate_y = b.coordinate_y
from
    public.deployment b
where
    a.id = target.deployment_id
    and b.id = other.deployment_id;

update
    public.deployment
set
    room_id = location.room_id,
    coordinate_x = location.coordinate_x,
    coordinate_y = location.coordinate_y
where
    id = other.deployment_id;

set
    constraints public.deployment_cell_unique immediate;

result := target.id;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.swap_deployments(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.swap_deployments(text, jsonb) to service_role;