-- Create a public profile and system-provisioning audit event for an Auth account supplied by a trusted service-key script.
-- Trusted administrative script only. No human actor is claimed for service-key provisioning.
create function public.create_script_profile(p_auth uuid, p_values jsonb) returns void language plpgsql security definer
set
  search_path = '' as $$ begin if not exists(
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

insert into
  public.system_log(title, type, metadata)
values
  (
    'User created',
    'USER_CREATED',
    jsonb_build_object(
      'user_id',
      p_values ->> 'id',
      'actor_id',
      null,
      'source',
      'bulk-provision'
    )
  );

end $$;

revoke all on function public.create_script_profile(uuid, jsonb)
from
  public,
  anon,
  authenticated;

grant execute on function public.create_script_profile(uuid, jsonb) to service_role;