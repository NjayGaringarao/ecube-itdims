-- Schedule cleanup by the file owner's identity, preserving the upload grace period.
create function private.schedule_file_cleanup(p_actor text, p_file uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.file_lifecycle(owner_id, bucket, path, original_name, mime_type, size_bytes, file_id, state, available_at)
  select owner.id, f.bucket, f.path, f.original_name, f.mime_type, f.size_bytes, f.id, 'cleanup', now()
  from public.file f
  join public."user" owner on owner.id = p_actor
  where f.id = p_file and (
    (f.bucket = 'profile-pictures' and split_part(f.path, '/', 1) = owner.auth_id::text)
    or (f.bucket <> 'profile-pictures' and f.uploaded_by = owner.id)
  )
  on conflict (bucket, path) do update
    set state = 'cleanup', available_at = greatest(private.file_lifecycle.available_at, now())
    where private.file_lifecycle.owner_id = excluded.owner_id;
  if not found then
    raise exception 'Owned file unavailable' using errcode = '22023';
  end if;
end $$;

revoke all on function private.schedule_file_cleanup(text, uuid) from public, anon, authenticated, service_role;
