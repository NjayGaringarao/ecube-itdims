-- Refresh timestamps on bundles affected by user or device membership changes.
create function private.touch_membership_bundle() returns trigger language plpgsql security definer
set
  search_path = '' as $ $ begin if tg_op = 'UPDATE'
  and old.bundle_id is not distinct
from
  new.bundle_id then return null;

end if;

if tg_op <> 'INSERT' then
update
  public.bundle
set
  updated_at = clock_timestamp()
where
  id = old.bundle_id;

end if;

if tg_op <> 'DELETE' then
update
  public.bundle
set
  updated_at = clock_timestamp()
where
  id = new.bundle_id;

end if;

return null;

end $ $;

create trigger user_membership_touch
after
insert
  or
update
  or delete on public.user_bundle for each row execute function private.touch_membership_bundle();

create trigger device_membership_touch
after
insert
  or
update
  of bundle_id
  or delete on public.device for each row execute function private.touch_membership_bundle();

revoke all on function private.touch_membership_bundle()
from
  public,
  anon,
  authenticated;