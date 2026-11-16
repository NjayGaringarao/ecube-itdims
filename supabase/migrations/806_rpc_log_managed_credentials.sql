-- Record a confirmed Auth credential change without storing secrets, deduplicating retries by actor, user, and operation.
create function public.log_managed_credentials(p_actor text, p_id text, p_operation uuid) returns void language plpgsql
set
  search_path = '' as $$ begin -- A server-derived actor is authorized before the external Auth operation.
  perform pg_advisory_xact_lock(hashtextextended(p_operation :: text, 0));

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
      'user_id',
      p_id,
      'operation_id',
      p_operation,
      'stage',
      'credentials'
    )
  );

end if;

end $$;

revoke all on function public.log_managed_credentials(text, text, uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.log_managed_credentials(text, text, uuid) to service_role;