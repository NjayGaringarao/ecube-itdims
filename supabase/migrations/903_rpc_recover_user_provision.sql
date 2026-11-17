-- Find an Auth account from a previous creation attempt so the authorized backend can safely resume provisioning.
create function public.recover_user_provision(p_actor text, p_operation uuid) returns uuid language plpgsql security definer
set
  search_path = '' as $$ declare target uuid;

begin perform private.assert_user_manager(p_actor);

select
  id into target
from
  auth.users
where
  raw_app_meta_data ->> 'users_operation' = p_operation :: text
  and raw_app_meta_data ->> 'users_actor' = p_actor;

return target;

end $$;

revoke all on function public.recover_user_provision(text, uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.recover_user_provision(text, uuid) to service_role;