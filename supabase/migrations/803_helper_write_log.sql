-- Write explicit transactional events for bundle and deployment operations.
create function private.write_log(p_actor text, p_title text, p_type public.system_log_type_enum, p_metadata jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public."user" where id = p_actor and status = 'ACTIVE') then
    raise exception 'An active actor is required' using errcode = '42501';
  end if;
  insert into public.system_log(title, type, metadata)
    values (p_title, p_type, p_metadata || jsonb_build_object('actor_id', p_actor));
end $$;

revoke all on function private.write_log(text,text,public.system_log_type_enum,jsonb) from public, anon, authenticated;
grant execute on function private.write_log(text,text,public.system_log_type_enum,jsonb) to service_role;
