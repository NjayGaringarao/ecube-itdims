-- Authorized update; triggers own the transactional audit events.
create function public.update_device(
  p_actor text,
  p_id text,
  p_original jsonb,
  p_values jsonb
) returns void language plpgsql security definer
set
  search_path = '' as $$ declare previous jsonb;

target public.device;

begin perform pg_advisory_xact_lock(724061);

perform private.assert_user_manager(p_actor);

previous := private.set_audit_context(p_actor, gen_random_uuid(), 'devices-management');

select
  * into target
from
  public.device
where
  id = p_id for
update
;

if not found then raise exception 'Device not found' using errcode = 'P0002';

end if;

if p_original is null
or to_jsonb(target) is distinct
from
  p_original then raise exception 'Device changed; reload before retrying' using errcode = '40001';

end if;

perform private.validate_device(p_values);

if p_values ->> 'id' is distinct
from
  p_id then raise exception 'Device ID is immutable' using errcode = '22023';

end if;

update
  public.device
set
  type = (p_values ->> 'type') :: public.device_type_enum,
  brand = nullif(btrim(p_values ->> 'brand'), ''),
  model = nullif(btrim(p_values ->> 'model'), ''),
  serial_no = nullif(btrim(p_values ->> 'serial_no'), ''),
  remarks = nullif(btrim(p_values ->> 'remarks', E' \t\n\r'), ''),
  condition = (p_values ->> 'condition') :: public.device_condition_enum,
  status = (p_values ->> 'status') :: public.device_status_enum
where
  id = p_id;

perform private.restore_audit_context(previous);

end $$;

revoke all on function public.update_device(text, text, jsonb, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.update_device(text, text, jsonb, jsonb) to service_role;