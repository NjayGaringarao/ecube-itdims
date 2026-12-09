-- Require a reason for every bundle and bundle-deployment mutation.
create function public.mutate_bundle_with_reason(
  p_actor text,
  p_operation text,
  p_values jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
  source text;
  result uuid;
begin
  if p_operation not in (
    'save_bundle',
    'delete_bundle',
    'place_bundle',
    'edit_placement',
    'move_deployment',
    'swap_deployments',
    'remove_bundle_deployment'
  ) then
    raise exception 'Unsupported bundle mutation' using errcode = '22023';
  end if;

  if jsonb_typeof(p_values) is distinct from 'object' then
    raise exception 'Bundle mutation values must be an object'
      using errcode = '22023';
  end if;

  source := case
    when p_operation in ('save_bundle', 'delete_bundle') then 'bundles-management'
    else 'deployment-management'
  end;

  previous := private.set_audit_context(p_actor, gen_random_uuid(), source);
  perform private.set_audit_reason(p_values->'reason');

  case p_operation
    when 'save_bundle' then
      result := public.save_bundle(p_actor, p_values);
    when 'delete_bundle' then
      result := public.delete_bundle(p_actor, p_values);
    when 'place_bundle' then
      result := public.place_bundle(p_actor, p_values);
    when 'edit_placement' then
      result := public.edit_placement(p_actor, p_values);
    when 'move_deployment' then
      result := public.move_deployment(p_actor, p_values);
    when 'swap_deployments' then
      result := public.swap_deployments(p_actor, p_values);
    when 'remove_bundle_deployment' then
      result := public.remove_bundle_deployment(p_actor, p_values);
  end case;

  perform private.restore_audit_context(previous);
  return result;
end
$$;

revoke all on function public.mutate_bundle_with_reason(text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.mutate_bundle_with_reason(text, text, jsonb)
  to service_role;

