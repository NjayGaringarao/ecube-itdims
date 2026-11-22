-- Support newest-first sticker queue reads with a stable device-ID tiebreaker.
create index sticker_print_queue_created_idx
  on public.sticker_print_queue (created_at desc, device_id);
