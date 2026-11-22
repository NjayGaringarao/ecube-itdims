-- Keep the shared sticker queue behind manager-authorized service RPCs.
revoke all on public.sticker_print_queue from public, anon, authenticated;
