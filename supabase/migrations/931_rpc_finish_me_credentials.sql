-- Record confirmed Auth changes and deduplicate their audit event, or retain an uncertain result without claiming success.
create function public.finish_me_credentials(p_actor text,p_auth uuid,p_operation uuid,p_state text) returns void language plpgsql security definer set search_path='' as $$
declare operation private.me_credentials;
profile_name text;
begin
 -- A trusted server confirms the external result for the identity reserved before Auth.
 -- Later deactivation must not erase the audit of an already-confirmed change.
 if p_state is null or p_state not in ('complete','failed','uncertain') then raise exception 'Invalid result' using errcode='22023'; end if;
 select * into operation from private.me_credentials where id=p_operation and actor_id=p_actor and auth_id=p_auth for update;
 if not found then raise exception 'Operation missing' using errcode='22023'; end if;
 if operation.state='complete' then return; end if;
 if p_state='complete' then
  select name into strict profile_name from public."user" where id=p_actor;
  insert into public.system_log(title,type,metadata) values('User credentials updated','USER_UPDATED',jsonb_build_object('actor_id',p_actor,'actor_name',profile_name,'user_id',p_actor,'user_name',profile_name,'operation_id',p_operation,'stage','credentials','source','me','kind',operation.kind));
 end if;
 update private.me_credentials set state=p_state where id=p_operation;
end $$;
revoke all on function public.finish_me_credentials(text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.finish_me_credentials(text,uuid,uuid,text) to service_role;
