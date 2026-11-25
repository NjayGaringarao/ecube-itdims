-- Clear all print candidates after checking manager authorization.
create function public.clear_print_candidates(p_actor text)
returns integer language plpgsql security definer
set search_path = '' as $$
declare
  removed integer;
begin
  perform pg_advisory_xact_lock(724063);
  perform private.assert_user_manager(p_actor);

  delete from public.sticker_print_candidate;
  get diagnostics removed = row_count;
  return removed;
end $$;

revoke all on function public.clear_print_candidates(text)
from public, anon, authenticated;
grant execute on function public.clear_print_candidates(text) to service_role;
