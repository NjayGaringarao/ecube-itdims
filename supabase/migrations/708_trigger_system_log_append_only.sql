-- Reject updates and deletions of existing system log records.
create function private.reject_log_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'System logs are append-only'; end $$;
create trigger system_log_append_only before update or delete on public.system_log for each row execute function private.reject_log_mutation();

revoke all on function private.reject_log_mutation() from public, anon, authenticated;
