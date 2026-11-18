-- Reserve one bounded self-service credential operation; retries cannot repeat an external Auth write.
create function public.begin_me_credentials(p_actor text,p_auth uuid,p_operation uuid,p_kind text,p_email text default null) returns text language plpgsql security definer set search_path='' as $$
declare operation private.me_credentials;
begin
 perform private.assert_self(p_actor,p_auth);
 if p_kind is null or p_kind not in ('username','password') then raise exception 'Invalid credential operation' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor,711));
 select * into operation from private.me_credentials where id=p_operation;
 if found then
  if operation.actor_id<>p_actor or operation.auth_id<>p_auth or operation.kind<>p_kind or operation.desired_email is distinct from p_email then raise exception 'Operation mismatch' using errcode='42501'; end if;
  return operation.state;
 end if;
 update private.me_credentials set state='expired' where actor_id=p_actor and state in ('pending','uncertain') and expires_at<now();
 if exists(select 1 from private.me_credentials where actor_id=p_actor and state in ('pending','uncertain')) then raise exception 'Another credential operation is pending' using errcode='40001'; end if;
 insert into private.me_credentials(id,actor_id,auth_id,kind,desired_email) values(p_operation,p_actor,p_auth,p_kind,p_email);
 return 'new';
end $$;
revoke all on function public.begin_me_credentials(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.begin_me_credentials(text,uuid,uuid,text,text) to service_role;
