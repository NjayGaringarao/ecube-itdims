-- Reserve an immutable object path for the caller or for a manager's target profile.
create function public.prepare_file_upload(
  p_actor text, p_auth uuid, p_name text, p_mime text, p_size bigint,
  p_bucket text, p_extension text, p_target text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  task private.file_lifecycle;
  bucket storage.buckets;
  owner_auth uuid := p_auth;
begin
  perform private.assert_self(p_actor, p_auth);
  if p_target is not null then
    perform private.assert_user_manager(p_actor);
    select auth_id into owner_auth from public."user" where id = p_target;
    if not found or p_bucket is distinct from 'profile-pictures' then
      raise exception 'Managed upload target or purpose unavailable' using errcode = '22023';
    end if;
  end if;

  select * into bucket from storage.buckets where id = p_bucket and not public;
  if not found or p_name is null or btrim(p_name) = '' or length(p_name) > 255
    or p_size is null or p_size < 1 or p_mime is null or btrim(p_mime) = ''
    or p_extension is null or p_extension !~ '^[a-z0-9]{1,16}$'
    or (bucket.file_size_limit is not null and p_size > bucket.file_size_limit)
    or (bucket.allowed_mime_types is not null and not (p_mime = any(bucket.allowed_mime_types))) then
    raise exception 'Invalid file input or upload purpose' using errcode = '22023';
  end if;

  insert into private.file_lifecycle(owner_id, requested_by, bucket, path, original_name, mime_type, size_bytes)
  values (
    coalesce(p_target, p_actor), case when p_target is not null then p_actor end,
    p_bucket, owner_auth::text || '/' || gen_random_uuid()::text || '.' || p_extension,
    btrim(p_name), p_mime, p_size
  )
  returning * into task;
  return jsonb_build_object('id', task.id, 'path', task.path, 'bucket', task.bucket);
end $$;

revoke all on function public.prepare_file_upload(text, uuid, text, text, bigint, text, text, text)
  from public, anon, authenticated;
grant execute on function public.prepare_file_upload(text, uuid, text, text, bigint, text, text, text)
  to service_role;
