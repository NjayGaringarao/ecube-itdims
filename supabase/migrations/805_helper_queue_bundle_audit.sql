-- Preserve the first bundle before-image and verified attribution in a transaction.
create function private.queue_bundle_audit(p_id uuid, p_new boolean default false) returns void language plpgsql security definer
set
    search_path = '' as $$ declare context jsonb;

begin if p_id is null then return;

end if;

set
    constraints private.flush_pending_bundle_audit deferred;

select
    jsonb_build_object(
        'actor_id',
        context_row.actor_id,
        'actor_name',
        context_row.actor_name,
        'operation_id',
        context_row.operation_id,
        'source',
        context_row.source
    ) || case
        when context_row.reason is null then '{}'::jsonb
        else jsonb_build_object('reason', context_row.reason)
    end into context
from
    private.user_audit_context context_row
where
    transaction_id = txid_current()
    and backend_id = pg_backend_pid();

if current_setting('role', true) = 'authenticated' then context := jsonb_build_object(
    'actor_id',
    private.actor_id(),
        'actor_name',
        (select name from public."user" where id = private.actor_id()),
    'source',
    'authenticated'
);

end if;

context := coalesce(
    context,
    jsonb_build_object(
        'actor_id',
        null,
        'actor_name',
        null,
        'source',
case
            when current_setting('role', true) = 'service_role' then 'service-role'
            else 'manual-sql'
        end
    )
);

insert into
    private.bundle_audit_pending
values
(
        txid_current(),
        pg_backend_pid(),
        p_id,
        case
            when p_new then null
            else private.bundle_snapshot(p_id)
        end,
        context
    ) on conflict do nothing;

end $$;

revoke all on function private.queue_bundle_audit(uuid, boolean)
from
    public,
    anon,
    authenticated,
    service_role;
