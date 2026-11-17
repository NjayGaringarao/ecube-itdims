-- Save bundle atomically with verified attribution and stale-write protection.
create function public.save_bundle(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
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

previous := private.set_audit_context(p_actor, gen_random_uuid(), 'bundles-management');

if p_values ->> 'id' is null then
insert into
    public.bundle(name)
values
(btrim(p_values ->> 'name')) returning id into result;

else target := private.lock_bundle(
    (p_values ->> 'id') :: uuid,
(p_values ->> 'expected') :: timestamptz
);

result := target.id;

end if;

perform private.save_bundle(
    result,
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

if p_values ->> 'deployment_id' is null
and target.deployment_id is not null then
update
    public.bundle
set
    deployment_id = null
where
    id = result;

delete from
    public.deployment
where
    id = target.deployment_id;

elsif p_values ->> 'deployment_id' is not null
and (p_values ->> 'deployment_id') :: uuid is distinct
from
    target.deployment_id then raise exception 'Use the deployment map to place a bundle' using errcode = '22023';

end if;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.save_bundle(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.save_bundle(text, jsonb) to service_role;