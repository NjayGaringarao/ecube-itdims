-- Maintain the print candidate row version used to confirm a printed snapshot.
create function private.touch_sticker_print_candidate() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger sticker_print_candidate_touch
before update on public.sticker_print_candidate
for each row execute function private.touch_sticker_print_candidate();

revoke all on function private.touch_sticker_print_candidate()
from public, anon, authenticated;

grant execute on function private.touch_sticker_print_candidate() to service_role;
