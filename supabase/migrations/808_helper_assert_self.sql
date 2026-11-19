-- Recheck the server-derived public and Auth identity for self-service RPCs.
create function private.assert_self(p_actor text,p_auth uuid) returns void language plpgsql set search_path='' as $$
begin
 perform id from public."user" where id=p_actor and auth_id=p_auth and status='ACTIVE' for update;
 if not found then raise exception 'Active self profile required' using errcode='42501'; end if;
end $$;
revoke all on function private.assert_self(text,uuid) from public,anon,authenticated,service_role;
