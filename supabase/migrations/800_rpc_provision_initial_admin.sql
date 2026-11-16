-- Provision an initial IT/Executive profile with explicit bootstrap attribution.
-- Only the service key can invoke this; no preexisting human actor is required.
create function public.provision_initial_admin(p_auth uuid, p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $ $ declare previous_context jsonb;

begin if p_values ->> 'role' not in ('IT', 'EXECUTIVE') then raise exception 'Bootstrap role must be IT or EXECUTIVE';

end if;

if not exists(
  select
    1
  from
    auth.users
  where
    id = p_auth
    and lower(email) = lower(p_values ->> 'username') || '@gmail.com'
) then raise exception 'Auth identity does not match the bootstrap username';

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

previous_context := private.set_user_audit_context(null, null, 'bootstrap');

insert into
  public."user"(id, auth_id, name, role, status)
values
(
    p_values ->> 'id',
    p_auth,
    p_values ->> 'name',
    (p_values ->> 'role') :: public.role_enum,
    'ACTIVE'
  );

perform private.restore_user_audit_context(previous_context);

end $ $;

revoke all on function public.provision_initial_admin(uuid, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.provision_initial_admin(uuid, jsonb) to service_role;