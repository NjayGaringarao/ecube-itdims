-- Finalize a server-verified reservation inside the consumer's transaction, never as a separate commit.
create function private.finalize_file_upload(p_actor text,p_auth uuid,p_upload uuid,p_verified jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle;
begin
  perform private.assert_self(p_actor,p_auth);
  select * into task from private.file_lifecycle
  where id=p_upload and owner_id=p_actor and split_part(path,'/',1)=p_auth::text
    and state='upload' and available_at>now() for update;
  if not found or p_verified is null or p_verified->>'mime_type' is distinct from task.mime_type
    or (p_verified->>'size_bytes')::bigint is distinct from task.size_bytes then
    raise exception 'Unverified upload' using errcode='22023';
  end if;
  if not exists(select 1 from storage.objects where bucket_id=task.bucket and name=task.path) then
    raise exception 'Uploaded object missing' using errcode='22023';
  end if;
  insert into public.file(id,bucket,path,original_name,mime_type,size_bytes,uploaded_by)
  values(task.id,task.bucket,task.path,task.original_name,task.mime_type,task.size_bytes,p_actor);
  update private.file_lifecycle set file_id=task.id,state='linked' where id=task.id;
  return task.id;
end $$;
revoke all on function private.finalize_file_upload(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
