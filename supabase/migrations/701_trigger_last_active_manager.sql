-- Prevent disabling, demoting, or deleting the last active IT/Executive account using a concurrency-safe manager count.
-- A locked counter serializes membership changes, including concurrent updates.
-- Zero is permitted only before the first administrator is provisioned.
create table private.management_guard (
  singleton boolean primary key default true check (singleton),
  active_count bigint not null check (active_count >= 0)
);

insert into
  private.management_guard(singleton, active_count)
select
  true,
  count(*)
from
  public."user"
where
  status = 'ACTIVE'
  and role in ('IT', 'EXECUTIVE');

revoke all on private.management_guard
from
  public,
  anon,
  authenticated,
  service_role;

-- Maintain the locked active-manager count and reject removal of the final active manager.
create function private.preserve_active_manager() returns trigger language plpgsql security definer
set
  search_path = '' as $$ declare was_manager boolean := false;

is_manager boolean := false;

begin if tg_op <> 'INSERT' then was_manager := old.status = 'ACTIVE'
and old.role in ('IT', 'EXECUTIVE');

end if;

if tg_op <> 'DELETE' then is_manager := new.status = 'ACTIVE'
and new.role in ('IT', 'EXECUTIVE');

end if;

if was_manager
and not is_manager then
update
  private.management_guard
set
  active_count = active_count - 1
where
  singleton
  and active_count > 1;

if not found then raise exception 'The last active IT or Executive account cannot be disabled, demoted, or deleted.' using errcode = 'PUM01';

end if;

elsif is_manager
and not was_manager then
update
  private.management_guard
set
  active_count = active_count + 1
where
  singleton;

if not found then raise exception 'Management guard is not initialized';

end if;

end if;

if tg_op = 'DELETE' then return old;

end if;

return new;

end $$;

create trigger preserve_active_manager before
insert
  or
update
  of role,
  status
  or delete on public."user" for each row execute function private.preserve_active_manager();

-- Reject truncation because it bypasses the row-level manager-count protection.
create function private.prevent_user_truncate() returns trigger language plpgsql
set
  search_path = '' as $$ begin raise exception 'User truncation bypasses administrator protection; delete individual records instead.' using errcode = 'PUM01';

end $$;

create trigger prevent_user_truncate before truncate on public."user" for each statement execute function private.prevent_user_truncate();

revoke all on function private.preserve_active_manager(),
private.prevent_user_truncate()
from
  public,
  anon,
  authenticated,
  service_role;