-- Reject operations whose actor is not an active IT or Executive user.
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
