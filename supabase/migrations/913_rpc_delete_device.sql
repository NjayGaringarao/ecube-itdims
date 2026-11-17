-- Authorized delete; triggers own the transactional audit events.
create function public.delete_device(p_actor text, p_id text, p_original jsonb) returns void language plpgsql security definer
set
  search_path = '' as $ $ declare previous jsonb;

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

delete from
  public.device
where
  id = p_id;

perform private.restore_audit_context(previous);

end $ $;

revoke all on function public.delete_device(text, text, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.delete_device(text, text, jsonb) to service_role;