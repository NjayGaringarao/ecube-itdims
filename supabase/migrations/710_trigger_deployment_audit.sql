-- Audit meaningful placement changes and advance the owning bundle revision.
create function private.audit_deployment() returns trigger language plpgsql security definer
set
    search_path = '' as $$ declare context jsonb;

target uuid;

event public.system_log_type_enum;

old_value jsonb;

new_value jsonb;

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
        context_row.actor_id,
        'actor_name',
        context_row.actor_name,
        'operation_id',
        context_row.operation_id,
        'source',
        context_row.source
    ) into context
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

if tg_op <> 'INSERT' then
old_value := to_jsonb(old) || jsonb_build_object(
    'room_name',
    (select name from public.room where id = old.room_id)
);
end if;

if tg_op <> 'DELETE' then
new_value := to_jsonb(new) || jsonb_build_object(
    'room_name',
    (select name from public.room where id = new.room_id)
);
end if;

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
            old_value,
            'new',
            new_value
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

end $$;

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
