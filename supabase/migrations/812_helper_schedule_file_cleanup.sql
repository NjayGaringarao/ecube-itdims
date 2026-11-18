-- Schedule owned metadata for cleanup in the consumer's transaction, preserving live upload grace periods.
create function private.schedule_file_cleanup(p_actor text,p_file uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  insert into private.file_lifecycle(owner_id,bucket,path,original_name,mime_type,size_bytes,file_id,state,available_at)
  select p_actor,bucket,path,original_name,mime_type,size_bytes,id,'cleanup',now()
  from public.file where id=p_file and uploaded_by=p_actor
  on conflict(bucket,path) do update set state='cleanup',available_at=greatest(private.file_lifecycle.available_at,now());
  if not found then raise exception 'Owned file unavailable' using errcode='22023'; end if;
end $$;
revoke all on function private.schedule_file_cleanup(text,uuid) from public,anon,authenticated,service_role;
