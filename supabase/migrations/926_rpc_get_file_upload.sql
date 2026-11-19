-- Read a valid upload reservation only for its verified owner; never accept an arbitrary object path.
create function public.get_file_upload(p_actor text,p_auth uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle;
begin
 perform private.assert_self(p_actor,p_auth);
 select * into task from private.file_lifecycle where id=p_id and owner_id=p_actor and split_part(path,'/',1)=p_auth::text and state='upload' and available_at>now();
 if not found then raise exception 'Upload expired or unavailable' using errcode='22023'; end if;
 return to_jsonb(task)-'claim_token';
end $$;
revoke all on function public.get_file_upload(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_file_upload(text,uuid,uuid) to service_role;
