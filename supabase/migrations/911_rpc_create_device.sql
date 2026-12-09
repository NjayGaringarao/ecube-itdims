-- Authorized create; triggers own the transactional audit events.
create function public.create_device(p_actor text, p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $$ declare previous jsonb;

target public.device;

begin perform pg_advisory_xact_lock(724061);

perform private.assert_user_manager(p_actor);

previous := private.set_audit_context(p_actor, gen_random_uuid(), 'devices-management');

perform private.validate_device(p_values);

insert into
  public.device(
    id,
    type,
    brand,
    model,
    serial_no,
    remarks,
    condition,
    status
  )
values
  (
    p_values ->> 'id',
    (p_values ->> 'type') :: public.device_type_enum,
    nullif(btrim(p_values ->> 'brand'), ''),
    nullif(btrim(p_values ->> 'model'), ''),
    nullif(btrim(p_values ->> 'serial_no'), ''),
    nullif(btrim(p_values ->> 'remarks', E' \t\n\r'), ''),
    (p_values ->> 'condition') :: public.device_condition_enum,
    (p_values ->> 'status') :: public.device_status_enum
  );

perform private.restore_audit_context(previous);

end $$;

revoke all on function public.create_device(text, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.create_device(text, jsonb) to service_role;