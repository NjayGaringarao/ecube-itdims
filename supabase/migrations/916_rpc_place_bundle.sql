-- Place bundle atomically with verified attribution and stale-write protection.
create function public.place_bundle(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
set
    search_path = '' as $ $ declare previous jsonb;

target public.bundle;

result uuid;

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

if target.deployment_id is not null then raise exception 'Bundle already deployed' using errcode = '40001';

end if;

insert into
    public.deployment(room_id, name, coordinate_x, coordinate_y, type)
values
(
        (p_values ->> 'room_id') :: uuid,
        btrim(p_values ->> 'deploymentName'),
(p_values ->> 'x') :: integer,
(p_values ->> 'y') :: integer,
(p_values ->> 'deploymentType') :: public.deployment_type_enum
    ) returning id into result;

update
    public.bundle
set
    deployment_id = result
where
    id = target.id;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.place_bundle(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.place_bundle(text, jsonb) to service_role;