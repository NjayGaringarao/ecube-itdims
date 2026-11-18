-- Commit the self profile and verified file metadata together, enqueueing old-picture cleanup atomically.
create function public.save_me_profile(p_actor text,p_auth uuid,p_original jsonb,p_name text,p_intent text,p_upload uuid default null,p_verified jsonb default null,p_operation uuid default gen_random_uuid()) returns void language plpgsql security definer set search_path='' as $$
declare profile public."user"; picture uuid; previous jsonb;
begin
 perform private.assert_self(p_actor,p_auth);
 select * into strict profile from public."user" where id=p_actor for update;
 if p_original is null or profile.name is distinct from p_original->>'name' or profile.picture_file_id is distinct from (p_original->>'picture_file_id')::uuid then raise exception 'Profile changed; reload and review' using errcode='40001'; end if;
 if p_name is null or btrim(p_name)='' or length(p_name)>120 or p_intent is null or p_intent not in ('keep','replace','remove') then raise exception 'Invalid profile values' using errcode='22023'; end if;
 picture:=profile.picture_file_id;
 if p_intent='remove' then picture:=null;
 elsif p_intent='replace' then
  picture:=private.finalize_file_upload(p_actor,p_auth,p_upload,p_verified);
 end if;
 previous:=private.set_audit_context(p_actor,p_operation,'me');
 update public."user" set name=btrim(p_name),picture_file_id=picture where id=p_actor and (name,picture_file_id) is distinct from (btrim(p_name),picture);
 if profile.picture_file_id is not null and profile.picture_file_id is distinct from picture then
  perform private.schedule_file_cleanup(p_actor,profile.picture_file_id);
 end if;
 perform private.restore_audit_context(previous);
end $$;
revoke all on function public.save_me_profile(text,uuid,jsonb,text,text,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_me_profile(text,uuid,jsonb,text,text,uuid,jsonb,uuid) to service_role;
