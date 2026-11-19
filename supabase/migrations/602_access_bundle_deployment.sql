-- Require trusted transaction RPCs for bundle, membership, and placement mutations.
revoke
insert
,
update
,
    delete on public.bundle,
    public.user_bundle,
    public.deployment
from
    anon,
    authenticated;