-- Lock a bundle and reject an outdated edit or destructive confirmation.
create function private.lock_bundle(p_id uuid, p_expected timestamptz) returns public.bundle language plpgsql
set
    search_path = '' as $ $ declare target public.bundle;

begin
select
    * into target
from
    public.bundle
where
    id = p_id for
update
;

if not found then raise exception 'Bundle not found' using errcode = 'P0002';

end if;

if p_expected is null
or target.updated_at is distinct
from
    p_expected then raise exception 'Bundle changed; refresh before retrying' using errcode = '40001';

end if;

return target;

end $ $;

revoke all on function private.lock_bundle(uuid, timestamptz)
from
    public,
    anon,
    authenticated,
    service_role;