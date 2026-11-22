-- Enforce borrow lifecycle and serialize competing inventory writes.
create function private.guard_device_borrow () returns trigger language plpgsql security definer
set
  search_path = '' as $$
declare
  device public.device;
  source uuid;
begin
  if tg_op = 'INSERT' then
    select b.source_bundle_id into strict source from public.borrow b where b.id = new.borrow_id;
    select d.* into device from public.device d where d.id = new.device_id for update;
    if not found or device.status <> 'INVENTORY'
      or device.bundle_id is distinct from source
      or new.resolved_at is not null then
      raise exception 'The device is no longer eligible from the selected source.' using errcode = '22023';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Borrow history is retained.' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'resolved_at') <> (to_jsonb(old) - 'resolved_at')
    or (old.resolved_at is not null and new.resolved_at is distinct from old.resolved_at) then
    raise exception 'Borrow history is immutable.' using errcode = '23514';
  end if;
  return new;
end $$;

create function private.guard_borrowed_device () returns trigger language plpgsql security definer
set
  search_path = '' as $$
begin
  if (new.bundle_id is distinct from old.bundle_id or new.status is distinct from old.status)
    and exists (select 1 from public.device_borrow x where x.device_id = old.id and x.resolved_at is null) then
    raise exception 'Return this device before changing its allocation or status.' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger inventory_write_lock
before insert or update or delete on public.device_borrow for each statement
execute function private.lock_inventory_write ();

create trigger guard_device_borrow
before insert or update or delete on public.device_borrow for each row
execute function private.guard_device_borrow ();

create trigger guard_borrowed_device
before update of bundle_id,
status on public.device for each row
execute function private.guard_borrowed_device ();

revoke all on function private.guard_device_borrow (),
private.guard_borrowed_device ()
from
  public,
  anon,
  authenticated,
  service_role;
