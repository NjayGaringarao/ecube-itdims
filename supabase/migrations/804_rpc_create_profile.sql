-- Finalize a manager-provisioned account; the user audit trigger records creation.
create function public.create_profile(
  p_actor text,
  p_auth uuid,
  p_values jsonb,
  p_operation uuid
) returns void language plpgsql security definer
set
  search_path = '' as $ $ declare previous_context jsonb;

begin perform private.assert_user_manager(p_actor);

if not exists(
  select
    1
  from
    auth.users
  where
    id = p_auth
    and raw_app_meta_data ->> 'users_operation' = p_operation :: text
    and raw_app_meta_data ->> 'users_actor' = p_actor
) then raise exception 'Provisioning identity mismatch' using errcode = '42501';

end if;

if exists(
  select
    1
  from
    public."user"
  where
    id = p_values ->> 'id'
    and auth_id = p_auth
) then return;

end if;

previous_context := private.set_audit_context(p_actor, p_operation, 'users-management');

insert into
  public."user"(id, auth_id, name, role, status)
values
(
    p_values ->> 'id',
    p_auth,
    p_values ->> 'name',
    (p_values ->> 'role') :: public.role_enum,
    (p_values ->> 'status') :: public.user_status_enum
  );

perform private.restore_audit_context(previous_context);

end $ $;

revoke all on function public.create_profile(text, uuid, jsonb, uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.create_profile(text, uuid, jsonb, uuid) to service_role;