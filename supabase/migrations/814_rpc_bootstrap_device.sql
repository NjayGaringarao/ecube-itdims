-- Bootstrap devices with unknown details without inventing values or relaxing normal forms.
create function public.bootstrap_device(p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $ $ declare previous jsonb;

begin perform private.validate_bootstrap_device(p_values);

previous := private.set_audit_context(null, gen_random_uuid(), 'devices-bootstrap');

insert into
  public.device(id, type, brand, model, serial_no, condition, status)
values
(
    p_values ->> 'id',
(p_values ->> 'type') :: public.device_type_enum,
    coalesce(p_values ->> 'brand', ''),
    coalesce(p_values ->> 'model', ''),
    coalesce(p_values ->> 'serial_no', ''),
    (p_values ->> 'condition') :: public.device_condition_enum,
(p_values ->> 'status') :: public.device_status_enum
  );

perform private.restore_audit_context(previous);

end $ $;

revoke all on function public.bootstrap_device(jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.bootstrap_device(jsonb) to service_role;