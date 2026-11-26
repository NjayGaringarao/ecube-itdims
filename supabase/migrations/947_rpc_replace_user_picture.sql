-- Replace one managed profile picture and finalize its metadata and audit atomically.
create function public.replace_user_picture(
  p_actor text, p_auth uuid, p_target text, p_upload uuid,
  p_verified jsonb, p_operation uuid, p_original uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  old_picture uuid;
  new_picture uuid;
  previous_context jsonb;
begin
  perform private.assert_self(p_actor, p_auth);
  perform private.assert_user_manager(p_actor);

  select picture_file_id into strict old_picture
  from public."user" where id = p_target for update;
  if old_picture is distinct from p_original then
    raise exception 'Profile picture changed; reload before saving' using errcode = '40001';
  end if;

  new_picture := private.finalize_file_upload(p_actor, p_auth, p_upload, p_verified, p_target);
  previous_context := private.set_audit_context(p_actor, p_operation, 'users-management');

  update public."user" set picture_file_id = new_picture where id = p_target;
  if old_picture is not null then
    perform private.schedule_file_cleanup(p_target, old_picture);
  end if;
  perform private.restore_audit_context(previous_context);
  return new_picture;
end $$;

revoke all on function public.replace_user_picture(text, uuid, text, uuid, jsonb, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.replace_user_picture(text, uuid, text, uuid, jsonb, uuid, uuid)
  to service_role;
