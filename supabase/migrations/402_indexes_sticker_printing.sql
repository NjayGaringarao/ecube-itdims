-- Support newest-first print candidate reads with a stable device-ID tiebreaker.
create index sticker_print_candidate_created_idx
  on public.sticker_print_candidate (created_at desc, device_id);
