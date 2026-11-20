-- Finalize an upload for its reserved owner while recording the actual uploader.
create function private.finalize_file_upload(
  p_actor text, p_auth uuid, p_upload uuid, p_verified jsonb, p_target text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare task private.file_lifecycle;
begin
  task := private.resolve_file_upload(p_actor, p_auth, p_upload, p_target is not null);
  if task.owner_id <> coalesce(p_target, p_actor)
    or p_verified is null or p_verified->>'mime_type' is distinct from task.mime_type
    or (p_verified->>'size_bytes')::bigint is distinct from task.size_bytes then
    raise exception 'Unverified upload' using errcode = '22023';
  end if;
  if not exists(select 1 from storage.objects where bucket_id = task.bucket and name = task.path) then
    raise exception 'Uploaded object missing' using errcode = '22023';
  end if;

  insert into public.file(id, bucket, path, original_name, mime_type, size_bytes, uploaded_by)
  values (task.id, task.bucket, task.path, task.original_name, task.mime_type, task.size_bytes, p_actor);
  update private.file_lifecycle set file_id = task.id, state = 'linked' where id = task.id;
  return task.id;
end $$;

revoke all on function private.finalize_file_upload(text, uuid, uuid, jsonb, text)
  from public, anon, authenticated, service_role;
