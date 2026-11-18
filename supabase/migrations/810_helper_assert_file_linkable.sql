-- Serialize new references with Files cleanup claims; consumers enforce their own eligibility rules.
create function private.assert_file_linkable(p_file uuid) returns void
language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle;
begin
  select * into task from private.file_lifecycle where file_id=p_file for update;
  if found and task.state in ('cleanup','deleting') then
    raise exception 'File scheduled for cleanup' using errcode='23514';
  end if;
end $$;
revoke all on function private.assert_file_linkable(uuid) from public,anon,authenticated,service_role;
