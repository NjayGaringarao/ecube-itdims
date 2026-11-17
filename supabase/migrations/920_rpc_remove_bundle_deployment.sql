-- Remove bundle deployment atomically with verified attribution and stale-write protection.
create function public.remove_bundle_deployment(p_actor text, p_values jsonb) returns uuid language plpgsql security definer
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

update
    public.bundle
set
    deployment_id = null
where
    id = target.id
    and deployment_id is not null;

delete from
    public.deployment
where
    id = target.deployment_id;

result := target.id;

perform private.restore_audit_context(previous);

return result;

end $ $;

revoke all on function public.remove_bundle_deployment(text, jsonb)
from
    public,
    anon,
    authenticated;

grant execute on function public.remove_bundle_deployment(text, jsonb) to service_role;