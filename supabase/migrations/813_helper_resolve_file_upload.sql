-- Lock an active reservation in the self-service or manager scope that issued it.
create function private.resolve_file_upload(
  p_actor text, p_auth uuid, p_id uuid, p_managed boolean
) returns private.file_lifecycle
language plpgsql set search_path = '' as $$
declare task private.file_lifecycle;
begin
  perform private.assert_self(p_actor, p_auth);
  if p_managed then
    perform private.assert_user_manager(p_actor);
  end if;

  select upload.* into task
  from private.file_lifecycle upload
  join public."user" owner on owner.id = upload.owner_id
  where upload.id = p_id
    and upload.state = 'upload' and upload.available_at > now()
    and split_part(upload.path, '/', 1) = owner.auth_id::text
    and case when p_managed then upload.requested_by = p_actor and upload.bucket = 'profile-pictures'
             else upload.requested_by is null and upload.owner_id = p_actor end
  for update of upload;
  if not found then
    raise exception 'Upload expired or unavailable' using errcode = '22023';
  end if;
  return task;
end $$;

revoke all on function private.resolve_file_upload(text, uuid, uuid, boolean)
  from public, anon, authenticated, service_role;
