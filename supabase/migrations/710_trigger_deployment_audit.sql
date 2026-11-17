-- Audit meaningful placement changes and advance the owning bundle revision.
create function private.audit_deployment() returns trigger language plpgsql security definer
set
    search_path = '' as $ $ declare context jsonb;

target uuid;

event public.system_log_type_enum;

begin if tg_op = 'UPDATE'
and new is not distinct
from
    old then return null;

end if;

target :=case
    when tg_op = 'DELETE' then old.id
    else new.id
end;

select
    jsonb_build_object(
        'actor_id',
        actor_id,
        'operation_id',
        operation_id,
        'source',
        source
    ) into context
from
    private.user_audit_context
where
    transaction_id = txid_current()
    and backend_id = pg_backend_pid();

if current_setting('role', true) = 'authenticated' then context := jsonb_build_object(
    'actor_id',
    private.actor_id(),
    'source',
    'authenticated'
);

end if;

context := coalesce(
    context,
    jsonb_build_object(
        'actor_id',
        null,
        'source',
case
            when current_setting('role', true) = 'service_role' then 'service-role'
            else 'manual-sql'
        end
    )
);

event :=case
    tg_op
    when 'INSERT' then 'DEPLOYMENT_CREATED'
    when 'DELETE' then 'DEPLOYMENT_DELETED'
    else 'DEPLOYMENT_UPDATED'
end;

insert into
    public.system_log(title, type, metadata)
values
(
        case
            tg_op
            when 'INSERT' then 'Deployment created'
            when 'DELETE' then 'Deployment deleted'
            else 'Deployment updated'
        end,
        event,
        context || jsonb_build_object(
            'deployment_id',
            target,
            'stage',
            'deployment',
            'old',
case
                when tg_op = 'INSERT' then null
                else to_jsonb(old)
            end,
            'new',
case
                when tg_op = 'DELETE' then null
                else to_jsonb(new)
            end
        )
    );

if tg_op = 'UPDATE' then
update
    public.bundle
set
    updated_at = clock_timestamp()
where
    deployment_id = target;

end if;

return null;

end $ $;

create trigger audit_deployment
after
insert
    or
update
    or delete on public.deployment for each row execute function private.audit_deployment();

revoke all on function private.audit_deployment()
from
    public,
    anon,
    authenticated,
    service_role;