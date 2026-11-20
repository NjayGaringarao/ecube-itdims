-- Preserve cleanup grace for the verified caller's signed transfer.
create function public.set_file_upload_expiry(
  p_actor text, p_auth uuid, p_id uuid, p_expires timestamptz, p_managed boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare task private.file_lifecycle;
begin
  if p_expires is null or p_expires <= now() then
    raise exception 'Invalid signed upload expiry' using errcode = '22023';
  end if;
  task := private.resolve_file_upload(p_actor, p_auth, p_id, p_managed);
  update private.file_lifecycle
    set available_at = greatest(available_at, p_expires + interval '1 hour')
    where id = task.id;
end $$;

revoke all on function public.set_file_upload_expiry(text, uuid, uuid, timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.set_file_upload_expiry(text, uuid, uuid, timestamptz, boolean)
  to service_role;
