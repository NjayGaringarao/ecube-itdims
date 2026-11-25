-- Keep the print candidates list behind manager-authorized service RPCs.
revoke all on public.sticker_print_candidate from public, anon, authenticated;
