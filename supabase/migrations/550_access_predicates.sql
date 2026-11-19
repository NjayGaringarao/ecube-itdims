-- Resolve active session identity and policy-level management access.
create function private.actor_id() returns text language sql stable security definer
set
  search_path = '' as $$
select
  id
from
  public."user"
where
  auth_id = auth.uid()
  and status = 'ACTIVE';

$$;

create function private.can_manage_users() returns boolean language sql stable security definer
set
  search_path = '' as $$
select
  exists (
    select
      1
    from
      public."user"
    where
      auth_id = auth.uid()
      and status = 'ACTIVE'
      and role in ('IT', 'EXECUTIVE')
  );

$$;

revoke all on function private.actor_id(),
private.can_manage_users()
from
  public,
  anon,
  authenticated;

grant usage on schema private to authenticated,
service_role;

grant execute on function private.actor_id(),
private.can_manage_users() to authenticated,
service_role;
