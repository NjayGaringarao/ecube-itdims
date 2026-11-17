-- Move deployment atomically with verified attribution and stale-write protection.
create function public.move_deployment(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
set
    search_path = '' as $ $ declare previous jsonb;

target public.bundle;

result uuid;

location public.deployment;

begin perform pg_advisory_xact_lock(724061);

perform private.assert_user_manager(p_actor);

previous := private.set_audit_context(
    p_actor,
    gen_random_uuid(),
    'deployment-management'
);

target := private.lock_bundle(
    (p_values ->> 'id') :: uuid,
(p_values ->> 'expected') :: timestamptz
);

if target.deployment_id is null
or target.deployment_id is distinct
from
    (p_values ->> 'deployment_id') :: uuid then raise exception 'Placement changed' using errcode = '40001';

end if;

select
    * into strict location
from
    public.deployment
where
    id = target.deployment_id for
update
;

if exists(
    select
        1
    from
        public.deployment
    where
        room_id =(p_values ->> 'room_id') :: uuid
        and coordinate_x =(p_values ->> 'x') :: integer
        and coordinate_y =(p_values ->> 'y') :: integer
        and id <> location.id
) then raise exception 'Cell now occupied' using errcode = '40001';

end if;

update
    public.deployment
set
    room_id =(p_values ->> 'room_id') :: uuid,
    coordinate_x =(p_values ->> 'x') :: integer,
    coordinate_y =(p_values ->> 'y') :: integer
where
    id = location.id
    and (room_id, coordinate_x, coordinate_y) is distinct
from
    (
        (p_values ->> 'room_id') :: uuid,
(p_values ->> 'x') :: integer,
(p_values ->> 'y') :: integer
    );

result := target.id;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.move_deployment(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.move_deployment(text, jsonb) to service_role;