-- Restore one unassigned device using the same nullable-detail rules as regular forms.
create function public.restore_device(p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $$ declare previous jsonb; existing public.device;

begin perform private.validate_device(p_values);

select * into existing from public.device where id = p_values->>'id' for update;
if found then
  if (existing.type::text, existing.brand, existing.model, existing.serial_no, existing.remarks,
      existing.condition::text, existing.status::text, existing.bundle_id)
    is distinct from (
      p_values->>'type', nullif(btrim(p_values->>'brand'), ''),
      nullif(btrim(p_values->>'model'), ''), nullif(btrim(p_values->>'serial_no'), ''),
      nullif(btrim(p_values->>'remarks', E' \t\n\r'), ''),
      p_values->>'condition', p_values->>'status', null::uuid
    ) then
    raise exception 'Existing device differs; no changes made' using errcode = '23505';
  end if;
  return;
end if;

previous := private.set_audit_context(null, gen_random_uuid(), 'application-restore');

insert into
  public.device(id, type, brand, model, serial_no, remarks, condition, status)
values
(
    p_values ->> 'id',
(p_values ->> 'type') :: public.device_type_enum,
    nullif(btrim(p_values ->> 'brand'), ''),
    nullif(btrim(p_values ->> 'model'), ''),
    nullif(btrim(p_values ->> 'serial_no'), ''),
    nullif(btrim(p_values->>'remarks', E' \t\n\r'), ''),
    (p_values ->> 'condition') :: public.device_condition_enum,
(p_values ->> 'status') :: public.device_status_enum
  );

perform private.restore_audit_context(previous);

end $$;

revoke all on function public.restore_device(jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.restore_device(jsonb) to service_role;
