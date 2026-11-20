-- Record a confirmed Auth credential change without storing secrets, deduplicating retries by actor, user, and operation.
create function public.log_credentials(p_actor text, p_id text, p_operation uuid, p_kind text) returns void language plpgsql
set
  search_path = '' as $$ declare actor_name text;

user_name text;

begin -- A server-derived actor is authorized before the external Auth operation.
  perform pg_advisory_xact_lock(hashtextextended(p_operation :: text, 0));

  if p_kind not in ('username', 'password', 'username_and_password') then
    raise exception 'Invalid credential kind' using errcode = '22023';
  end if;

  select name into strict actor_name from public."user" where id = p_actor;
  select name into strict user_name from public."user" where id = p_id;

if not exists(
  select
    1
  from
    public.system_log
  where
    metadata ->> 'operation_id' = p_operation :: text
    and metadata ->> 'stage' = 'credentials'
    and metadata ->> 'actor_id' = p_actor
    and metadata ->> 'user_id' = p_id
) then
insert into
  public.system_log(title, type, metadata)
values
  (
    'User credentials updated',
    'USER_UPDATED',
    jsonb_build_object(
      'actor_id',
      p_actor,
      'actor_name',
      actor_name,
      'user_id',
      p_id,
      'user_name',
      user_name,
      'operation_id',
      p_operation,
      'stage',
      'credentials',
      'source',
      'users-management',
      'kind',
      p_kind
    )
  );

end if;

end $$;

revoke all on function public.log_credentials(text, text, uuid, text)
from
  public,
  anon,
  authenticated;

grant execute on function public.log_credentials(text, text, uuid, text) to service_role;
