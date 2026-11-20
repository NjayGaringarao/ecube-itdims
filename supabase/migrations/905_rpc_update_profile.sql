-- Update a profile with authorization and stale-edit checks; triggers own its audit events.
create function public.update_profile(
  p_actor text,
  p_id text,
  p_original jsonb,
  p_values jsonb,
  p_operation uuid
) returns void language plpgsql security definer
set
  search_path = '' as $$ declare previous public."user";

previous_context jsonb;

begin perform private.assert_user_manager(p_actor);

select
  * into strict previous
from
  public."user"
where
  id = p_id for
update
;

if previous.name is distinct
from
  p_original ->> 'name'
  or previous.role :: text is distinct
from
  p_original ->> 'role'
  or previous.status :: text is distinct
from
  p_original ->> 'status' then raise exception 'Profile changed; reload before saving' using errcode = '40001';

end if;

if previous.name = p_values ->> 'name'
and previous.role :: text = p_values ->> 'role'
and previous.status :: text = p_values ->> 'status' then return;

end if;

previous_context := private.set_audit_context(p_actor, p_operation, 'users-management');

update
  public."user"
set
  name = p_values ->> 'name',
  role = (p_values ->> 'role') :: public.role_enum,
  status = (p_values ->> 'status') :: public.user_status_enum
where
  id = p_id;

perform private.restore_audit_context(previous_context);

end $$;

revoke all on function public.update_profile(text, text, jsonb, jsonb, uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.update_profile(text, text, jsonb, jsonb, uuid) to service_role;
