-- Enforce borrow lifecycle and serialize competing inventory writes.
create or replace function private.guard_device_borrow() returns trigger
language plpgsql security definer set search_path = '' as $$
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
