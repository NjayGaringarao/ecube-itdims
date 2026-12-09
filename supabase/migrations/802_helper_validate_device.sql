-- Validate shared device RPC input while allowing absent descriptive details.
create function private.validate_device(p_values jsonb) returns void language plpgsql
set
  search_path = '' as $$ declare field text;

value text;

maximum integer;

begin if jsonb_typeof(p_values) is distinct
from
  'object' then raise exception 'Device object required' using errcode = '22023';

end if;

if p_values - array ['id','type','brand','model','serial_no','remarks','condition','status'] <> '{}' :: jsonb then raise exception 'Unsupported device fields' using errcode = '22023';

end if;

foreach field in array array ['id','type','condition','status'] loop value := p_values ->> field;

if jsonb_typeof(p_values -> field) is distinct
from
  'string'
  or btrim(value) = ''
  or value <> btrim(value)
  or length(value) > 120 then raise exception 'Invalid device field: %',
  field using errcode = '22023';

end if;

end loop;

foreach field in array array ['brand','model','serial_no','remarks'] loop maximum := case
  when field = 'brand' then 100
  when field = 'remarks' then 1000
  else 120
end;

if (
  p_values ? field
  and jsonb_typeof(p_values -> field) not in ('string', 'null')
)
or length(btrim(p_values ->> field)) > maximum then raise exception 'Invalid device field: %',
field using errcode = '22023';

end if;

end loop;

perform (p_values ->> 'type') :: public.device_type_enum,
(p_values ->> 'condition') :: public.device_condition_enum,
(p_values ->> 'status') :: public.device_status_enum;

end $$;

revoke all on function private.validate_device(jsonb)
from
  public,
  anon,
  authenticated,
  service_role;