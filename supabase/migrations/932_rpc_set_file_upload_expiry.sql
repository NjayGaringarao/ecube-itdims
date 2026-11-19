-- Keep upload objects until the actual signed authorization has expired plus a cleanup grace period.
create function public.set_file_upload_expiry(p_actor text,p_auth uuid,p_id uuid,p_expires timestamptz) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.assert_self(p_actor,p_auth);
  if p_expires is null or p_expires <= now() then
    raise exception 'Invalid signed upload expiry' using errcode='22023';
  end if;
  update private.file_lifecycle set available_at=greatest(available_at,p_expires+interval '1 hour')
  where id=p_id and owner_id=p_actor and split_part(path,'/',1)=p_auth::text and state='upload';
  if not found then raise exception 'Upload reservation unavailable' using errcode='22023'; end if;
end $$;
revoke all on function public.set_file_upload_expiry(text,uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.set_file_upload_expiry(text,uuid,uuid,timestamptz) to service_role;
