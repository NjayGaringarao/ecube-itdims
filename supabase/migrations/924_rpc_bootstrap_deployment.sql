-- Restore one named placement atomically without moving bundles or overwriting occupied cells.

create function public.bootstrap_deployment(p_values jsonb) returns jsonb language plpgsql security definer
set
  search_path = '' as $$ declare room uuid;

target public.bundle;

placement public.deployment;

previous jsonb;

field text;

x integer;

y integer;

begin if jsonb_typeof(p_values) is distinct
from
  'object' then raise exception 'Invalid deployment input' using errcode = '22023';

end if;

if exists (
  select
    1
  from
    jsonb_object_keys(p_values) k
  where
    k not in (
      'room_name',
      'bundle_name',
      'name',
      'coordinate_x',
      'coordinate_y',
      'type'
    )
) then raise exception 'Unexpected deployment fields' using errcode = '22023';

end if;

foreach field in array array ['room_name', 'bundle_name', 'name', 'type'] loop if jsonb_typeof(p_values -> field) is distinct
from
  'string'
  or nullif(btrim(p_values ->> field), '') is null
  or length(p_values ->> field) > 120 then raise exception 'Invalid deployment text' using errcode = '22023';

end if;

end loop;

if jsonb_typeof(p_values -> 'coordinate_x') is distinct
from
  'number'
  or jsonb_typeof(p_values -> 'coordinate_y') is distinct
from
  'number'
  or p_values ->> 'type' not in ('WORKSTATION', 'NETWORK') then raise exception 'Invalid coordinates or deployment type' using errcode = '22023';

end if;

x := (p_values ->> 'coordinate_x') :: integer;

y := (p_values ->> 'coordinate_y') :: integer;

perform pg_advisory_xact_lock(724061);

select
  id into room
from
  public.room
where
  lower(name) = lower(btrim(p_values ->> 'room_name')) for share;

if not found then raise exception 'Room not found' using errcode = '23503';

end if;

select
  * into target
from
  public.bundle
where
  lower(name) = lower(btrim(p_values ->> 'bundle_name')) for
update
;

if not found then raise exception 'Bundle not found' using errcode = '23503';

end if;

if target.deployment_id is not null then
select
  * into strict placement
from
  public.deployment
where
  id = target.deployment_id for
update
;

if (
  placement.room_id,
  placement.name,
  placement.coordinate_x,
  placement.coordinate_y,
  placement.type :: text
) is distinct
from
  (
    room,
    btrim(p_values ->> 'name'),
    x,
    y,
    p_values ->> 'type'
  ) then raise exception 'Bundle already has a different placement' using errcode = '40001';

end if;

return jsonb_build_object('id', placement.id, 'created', false);

end if;

if exists(
  select
    1
  from
    public.deployment
  where
    room_id = room
    and coordinate_x = x
    and coordinate_y = y
) then raise exception 'Cell already occupied' using errcode = '23505';

end if;

previous := private.set_audit_context(null, gen_random_uuid(), 'deployment-bootstrap');

insert into
  public.deployment(room_id, name, coordinate_x, coordinate_y, type)
values
(
    room,
    btrim(p_values ->> 'name'),
    x,
    y,
    (p_values ->> 'type') :: public.deployment_type_enum
  ) returning * into placement;

update
  public.bundle
set
  deployment_id = placement.id
where
  id = target.id;

perform private.restore_audit_context(previous);

return jsonb_build_object('id', placement.id, 'created', true);

end $$;

revoke all on function public.bootstrap_deployment(jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.bootstrap_deployment(jsonb) to service_role;