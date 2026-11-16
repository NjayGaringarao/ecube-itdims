-- Update a public user profile with manager authorization, stale-edit protection, and transactional update/disable audit events.
create function public.update_managed_profile(
  p_actor text,
  p_id text,
  p_original jsonb,
  p_values jsonb,
  p_operation uuid
) returns void language plpgsql
set
  search_path = '' as $$ declare previous public."user";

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

update
  public."user"
set
  name = p_values ->> 'name',
  role =(p_values ->> 'role') :: public.role_enum,
  status =(p_values ->> 'status') :: public.user_status_enum
where
  id = p_id;

-- Actor may have demoted/disabled themselves; authorization was checked above.
insert into
  public.system_log(title, type, metadata)
values
  (
    'User updated',
    'USER_UPDATED',
    jsonb_build_object(
      'actor_id',
      p_actor,
      'user_id',
      p_id,
      'operation_id',
      p_operation
    )
  );

if previous.status = 'ACTIVE'
and p_values ->> 'status' = 'INACTIVE' then
insert into
  public.system_log(title, type, metadata)
values
  (
    'User disabled',
    'USER_DISABLED',
    jsonb_build_object(
      'actor_id',
      p_actor,
      'user_id',
      p_id,
      'operation_id',
      p_operation
    )
  );

end if;

end $$;

revoke all on function public.update_managed_profile(text, text, jsonb, jsonb, uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.update_managed_profile(text, text, jsonb, jsonb, uuid) to service_role;