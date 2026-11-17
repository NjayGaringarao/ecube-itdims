-- Bootstrap one public user for an existing Auth account; the script loops over records.
-- Service-key-only provisioning supports the initial administrator and every other role.
create function public.bootrap_user(p_auth uuid, p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $ $ declare previous_context jsonb;

begin if not exists(
  select
    1
  from
    auth.users
  where
    id = p_auth
    and lower(email) = lower(p_values ->> 'username') || '@gmail.com'
) then raise exception 'Auth identity does not match the configured username';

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

previous_context := private.set_audit_context(null, null, 'provisioning');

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

revoke all on function public.bootrap_user(uuid, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.bootrap_user(uuid, jsonb) to service_role;