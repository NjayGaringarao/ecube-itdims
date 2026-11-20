-- Verify picture ownership by the target's Storage folder, independent of the uploader.
create function private.guard_profile_picture() returns trigger
language plpgsql security definer set search_path = '' as $$
declare metadata public.file;
begin
  if new.picture_file_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.picture_file_id is not distinct from old.picture_file_id then
    return new;
  end if;

  perform private.assert_file_linkable(new.picture_file_id);
  select * into metadata from public.file where id = new.picture_file_id;
  if not found or metadata.bucket <> 'profile-pictures'
    or split_part(metadata.path, '/', 1) <> new.auth_id::text
    or metadata.mime_type not in ('image/jpeg', 'image/png', 'image/webp')
    or metadata.size_bytes not between 1 and 20971520 then
    raise exception 'Invalid profile picture' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger guard_profile_picture before insert or update of picture_file_id on public."user" for each row execute function private.guard_profile_picture();

revoke all on function private.guard_profile_picture() from public, anon, authenticated, service_role;
