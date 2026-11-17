-- Edit placement atomically with verified attribution and stale-write protection.
create function public.edit_placement(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
set
    search_path = '' as $ $ declare previous jsonb;

target public.bundle;

result uuid;

begin if jsonb_typeof(p_values -> 'user_ids') is distinct
from
    'array'
    or jsonb_typeof(p_values -> 'device_ids') is distinct
from
    'array' then raise exception 'Membership arrays required' using errcode = '22023';

end if;

perform pg_advisory_xact_lock(724061);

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

perform private.save_bundle(
    target.id,
    p_values ->> 'name',
    array(
        select
            jsonb_array_elements_text(p_values -> 'user_ids')
    ),
    array(
        select
            jsonb_array_elements_text(p_values -> 'device_ids')
    )
);

update
    public.deployment
set
    name = btrim(p_values ->> 'deploymentName'),
    type =(p_values ->> 'deploymentType') :: public.deployment_type_enum
where
    id = target.deployment_id
    and (name, type) is distinct
from
    (
        btrim(p_values ->> 'deploymentName'),
(p_values ->> 'deploymentType') :: public.deployment_type_enum
    );

result := target.id;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.edit_placement(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.edit_placement(text, jsonb) to service_role;