-- Maintain the sticker queue row version used to confirm a printed snapshot.
create function private.touch_sticker_print_queue() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger sticker_print_queue_touch
before update on public.sticker_print_queue
for each row execute function private.touch_sticker_print_queue();

revoke all on function private.touch_sticker_print_queue()
from public, anon, authenticated;

grant execute on function private.touch_sticker_print_queue() to service_role;
