-- Count only actual row changes for manager protection, so skipped upserts do not inflate the active-manager count.
-- AFTER counts only rows actually written. BEFORE INSERT would also run for
-- INSERT ... ON CONFLICT DO NOTHING and incorrectly increase the counter.
drop trigger preserve_active_manager on public."user";

create trigger preserve_active_manager
after
insert
  or
update
  of role,
  status
  or delete on public."user" for each row execute function private.preserve_active_manager();
