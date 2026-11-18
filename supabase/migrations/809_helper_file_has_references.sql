-- Files' reference registry; extend this helper when an attachment relationship is introduced.
create function private.file_has_references(p_file uuid) returns boolean
language sql stable security definer set search_path='' as $$
  -- Me currently supplies the only supported file relationship.
  select exists(select 1 from public."user" where picture_file_id=p_file);
$$;
revoke all on function private.file_has_references(uuid) from public,anon,authenticated,service_role;
