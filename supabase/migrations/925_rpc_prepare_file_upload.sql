-- Reserve an immutable actor-owned object key before issuing a signed upload token.
create function public.prepare_file_upload(p_actor text,p_auth uuid,p_name text,p_mime text,p_size bigint,p_bucket text,p_extension text) returns jsonb language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle; bucket storage.buckets;
begin
 perform private.assert_self(p_actor,p_auth);
 -- Bucket and extension come from the trusted server purpose, never browser policy.
 select * into bucket from storage.buckets where id=p_bucket and not public;
 if not found or p_name is null or btrim(p_name)='' or length(p_name)>255 or p_size is null or p_size<1
 or p_mime is null or btrim(p_mime)='' or p_extension is null or p_extension !~ '^[a-z0-9]{1,16}$'
 or (bucket.file_size_limit is not null and p_size>bucket.file_size_limit)
 or (bucket.allowed_mime_types is not null and not (p_mime=any(bucket.allowed_mime_types))) then
  raise exception 'Invalid file input or upload purpose' using errcode='22023';
 end if;
 insert into private.file_lifecycle(owner_id,bucket,path,original_name,mime_type,size_bytes)
 values(p_actor,p_bucket,p_auth::text||'/'||gen_random_uuid()::text||'.'||p_extension,btrim(p_name),p_mime,p_size) returning * into task;
 return jsonb_build_object('id',task.id,'path',task.path,'bucket',task.bucket);
end $$;
revoke all on function public.prepare_file_upload(text,uuid,text,text,bigint,text,text) from public,anon,authenticated;
grant execute on function public.prepare_file_upload(text,uuid,text,text,bigint,text,text) to service_role;
