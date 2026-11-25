-- Update one print candidate copy count with manager authorization.
create function public.update_print_candidate_copies(
  p_actor text,
  p_device text,
  p_copies integer
) returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(724063);
  perform private.assert_user_manager(p_actor);

  if p_device is null or p_device <> btrim(p_device) or p_device = ''
    or p_copies is null or p_copies not between 1 and 10 then
    raise exception 'Invalid sticker copies' using errcode = '22023';
  end if;

  update public.sticker_print_candidate
  set copies = p_copies
  where device_id = p_device;

  if not found then
    raise exception 'Print candidate not found' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.update_print_candidate_copies(text, text, integer)
from public, anon, authenticated;

grant execute on function public.update_print_candidate_copies(text, text, integer)
to service_role;
