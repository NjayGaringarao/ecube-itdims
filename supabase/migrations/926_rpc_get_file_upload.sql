-- Resolve a reservation for the verified caller and the server-selected upload scope.
create function public.get_file_upload(
  p_actor text, p_auth uuid, p_id uuid, p_managed boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare task private.file_lifecycle;
begin
  task := private.resolve_file_upload(p_actor, p_auth, p_id, p_managed);
  return to_jsonb(task) - 'claim_token';
end $$;

revoke all on function public.get_file_upload(text, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.get_file_upload(text, uuid, uuid, boolean) to service_role;
