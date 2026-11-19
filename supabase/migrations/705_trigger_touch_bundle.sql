-- Refresh the bundle update timestamp while preserving its creation timestamp.
create function private.touch_bundle() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.created_at := old.created_at;
  return new;
end $$;
create trigger touch_bundle before update on public.bundle for each row execute function private.touch_bundle();

revoke all on function private.touch_bundle() from public, anon, authenticated;
