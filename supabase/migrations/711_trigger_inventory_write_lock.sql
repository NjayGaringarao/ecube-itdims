-- Serialize inventory relationship writes before row locks to avoid cross-feature lock inversion.
-- Intentionally coarse for this inventory workload; transaction scoped and shared with mutation RPCs.
create function private.lock_inventory_write() returns trigger language plpgsql
set
    search_path = '' as $ $ begin perform pg_advisory_xact_lock(724061);

return null;

end $ $;

create trigger inventory_write_lock before
insert
    or
update
    or delete on public.bundle for each statement execute function private.lock_inventory_write();

create trigger inventory_write_lock before
insert
    or
update
    or delete on public.device for each statement execute function private.lock_inventory_write();

create trigger inventory_write_lock before
insert
    or
update
    or delete on public.deployment for each statement execute function private.lock_inventory_write();

create trigger inventory_write_lock before
insert
    or
update
    or delete on public.user_bundle for each statement execute function private.lock_inventory_write();

revoke all on function private.lock_inventory_write()
from
    public,
    anon,
    authenticated,
    service_role;