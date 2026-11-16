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

create function private.assert_user_manager(p_actor text) returns void language plpgsql
set
  search_path = '' as $$ begin perform id
from
  public."user"
where
  id = p_actor
  and status = 'ACTIVE'
  and role in ('IT', 'EXECUTIVE') for share;

if not found then raise exception 'Management access required' using errcode = '42501';

end if;

end $$;

revoke all on function private.assert_user_manager(text)
from
  public,
  anon,
  authenticated;

grant execute on function private.assert_user_manager(text) to service_role;