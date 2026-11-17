-- Local-only fixtures and assertions; no accounts, inventory, or logs survive.
\
set
    ON_ERROR_STOP on begin;

create function pg_temp.check_result(p_ok boolean, p_message text) returns void language plpgsql as $ $ begin if p_ok is distinct
from
    true then raise exception 'FAILED: %',
    p_message;

end if;

end $ $;

insert into
    auth.users(id, email)
values
    (
        'ff000000-0000-4000-8000-000000000001',
        'device-test-manager@gmail.com'
    ),
    (
        'ff000000-0000-4000-8000-000000000002',
        'device-test-agent@gmail.com'
    ),
    (
        'ff000000-0000-4000-8000-000000000003',
        'device-test-inactive@gmail.com'
    ),
    (
        'ff000000-0000-4000-8000-000000000004',
        'device-test-executive@gmail.com'
    ),
    (
        'ff000000-0000-4000-8000-000000000005',
        'device-test-tl@gmail.com'
    );

insert into
    public."user"(id, auth_id, name, role, status)
values
    (
        '__device_manager',
        'ff000000-0000-4000-8000-000000000001',
        'Device manager',
        'IT',
        'ACTIVE'
    ),
    (
        '__device_agent',
        'ff000000-0000-4000-8000-000000000002',
        'Device agent',
        'AGENT',
        'ACTIVE'
    ),
    (
        '__device_inactive',
        'ff000000-0000-4000-8000-000000000003',
        'Inactive manager',
        'IT',
        'INACTIVE'
    ),
    (
        '__device_exec',
        'ff000000-0000-4000-8000-000000000004',
        'Executive',
        'EXECUTIVE',
        'ACTIVE'
    ),
    (
        '__device_tl',
        'ff000000-0000-4000-8000-000000000005',
        'Team lead',
        'TL',
        'ACTIVE'
    );

insert into
    public.bundle(id, name)
values
(
        'ff000000-0000-4000-8000-000000000010',
        '__Device test bundle'
    );

set
    local role service_role;

select
    public.create_device(
        '__device_manager',
        '{"id":"__DEVICE-1","type":"HEADSET","brand":"Test","model":"One","serial_no":"__SERIAL-1","condition":"GOOD","status":"INVENTORY"}'
    );

reset role;

select
    pg_temp.check_result(
        (
            select
                count(*) = 1
            from
                public.system_log
            where
                metadata ->> 'device_id' = '__DEVICE-1'
                and type = 'DEVICE_CREATED'
                and metadata ->> 'actor_id' = '__device_manager'
                and metadata ->> 'source' = 'devices-management'
        ),
        'creation attribution'
    );

select
    pg_temp.check_result(
        not exists(
            select
                1
            from
                private.user_audit_context
        ),
        'RPC restores context'
    );

do $ $ declare original jsonb;

value jsonb;

total integer;

begin
select
    to_jsonb(d) into original
from
    public.device d
where
    id = '__DEVICE-1';

value := original - 'bundle_id';

select
    count(*) into total
from
    public.system_log
where
    metadata ->> 'device_id' = '__DEVICE-1';

perform public.update_device('__device_manager', '__DEVICE-1', original, value);

perform pg_temp.check_result(
    (
        select
            count(*) = total
        from
            public.system_log
        where
            metadata ->> 'device_id' = '__DEVICE-1'
    ),
    'no-op has no logs'
);

perform public.update_device(
    '__device_exec',
    '__DEVICE-1',
    original,
    value || '{"status":"FOR_DISPOSAL"}'
);

perform pg_temp.check_result(
    (
        select
            count(*) = total + 2
        from
            public.system_log
        where
            metadata ->> 'device_id' = '__DEVICE-1'
    ),
    'status emits update and status events'
);

begin perform public.update_device('__device_manager', '__DEVICE-1', original, value);

raise exception 'Stale edit accepted';

exception
when serialization_failure then null;

end;

begin perform public.delete_device('__device_manager', '__DEVICE-1', original);

raise exception 'Stale delete accepted';

exception
when serialization_failure then null;

end;

begin perform public.create_device(
    '__device_manager',
    value || '{"id":"__DEVICE-2","serial_no":"__serial-1"}'
);

raise exception 'Duplicate serial accepted';

exception
when unique_violation then null;

end;

begin perform public.create_device('__device_manager', value || '{"bundle_id":null}');

raise exception 'Assignment input accepted';

exception
when invalid_parameter_value then null;

end;

begin perform public.update_device(
    '__device_manager',
    '__DEVICE-1',
(
        select
            to_jsonb(d)
        from
            public.device d
        where
            id = '__DEVICE-1'
    ),
    value || '{"id":"renamed"}'
);

raise exception 'ID edit accepted';

exception
when invalid_parameter_value then null;

end;

begin perform public.create_device(
    '__device_agent',
    value || '{"id":"__DEVICE-2","serial_no":"__SERIAL-2"}'
);

raise exception 'Agent actor accepted';

exception
when insufficient_privilege then null;

end;

begin perform public.create_device(
    '__device_inactive',
    value || '{"id":"__DEVICE-2","serial_no":"__SERIAL-2"}'
);

raise exception 'Inactive actor accepted';

exception
when insufficient_privilege then null;

end;

end $ $;

-- Assignment changes from other paths are audited; detail updates preserve assignment.
update
    public.device
set
    bundle_id = 'ff000000-0000-4000-8000-000000000010'
where
    id = '__DEVICE-1';

do $ $ declare original jsonb;

begin
select
    to_jsonb(d) into original
from
    public.device d
where
    id = '__DEVICE-1';

perform public.update_device(
    '__device_manager',
    '__DEVICE-1',
    original,
(original - 'bundle_id') || '{"brand":"Changed","status":"DISPOSED"}'
);

perform pg_temp.check_result(
    (
        select
            bundle_id = 'ff000000-0000-4000-8000-000000000010'
        from
            public.device
        where
            id = '__DEVICE-1'
    ),
    'edit preserves assignment'
);

end $ $;

-- System bootstrap and literal whole-dataset search/pagination.
set
    local role service_role;

select
    public.bootstrap_device(
        '{"id":"__DEVICE-2","type":"MOUSE","brand":"Test","model":"Two","serial_no":"__SERIAL-2","condition":"NEW","status":"INVENTORY"}'
    );

reset role;

select
    pg_temp.check_result(
        exists(
            select
                1
            from
                public.system_log
            where
                metadata ->> 'device_id' = '__DEVICE-2'
                and type = 'DEVICE_CREATED'
                and metadata ->> 'source' = 'devices-bootstrap'
                and metadata -> 'actor_id' = 'null' :: jsonb
        ),
        'bootstrap system attribution'
    );

set
    local role authenticated;

select
    set_config(
        'request.jwt.claims',
        '{"sub":"ff000000-0000-4000-8000-000000000001","role":"authenticated"}',
        true
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 1
            from
                public.list_devices('__DEVICE-1')
        ),
        'ID search'
    );

select
    pg_temp.check_result(
        (
            select
                bundle_name = '__Device test bundle'
            from
                public.list_devices('__DEVICE-1')
        ),
        'real bundle name'
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 1
            from
                public.list_devices('__DEVICE-', null, null, 'all', null, 1)
        ),
        'bounded reads'
    );

select
    pg_temp.check_result(
        (
            select
                id = '__DEVICE-2'
            from
                public.list_devices('__DEVICE-', null, null, 'all', '__DEVICE-1', 1)
        ),
        'cursor'
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 1
            from
                public.list_devices('__DEVICE-', null, null, 'available')
        ),
        'availability'
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 1
            from
                public.list_devices('__DEVICE-', null, 'DISPOSED', 'in-use')
        ),
        'status separate from assignment'
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 0
            from
                public.list_devices('%')
        ),
        'literal search metacharacters'
    );

do $ $ begin begin perform public.create_device('__device_manager', '{}');

raise exception 'Client forged actor accepted';

exception
when insufficient_privilege then null;

end;

begin
update
    public.device
set
    brand = 'Bypass'
where
    id = '__DEVICE-1';

raise exception 'Direct client write accepted';

exception
when insufficient_privilege then null;

end;

begin perform private.set_audit_context('__device_manager', null, 'devices-management');

raise exception 'Context spoof accepted';

exception
when insufficient_privilege then null;

end;

end $ $;

select
    set_config(
        'request.jwt.claims',
        '{"sub":"ff000000-0000-4000-8000-000000000002","role":"authenticated"}',
        true
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 0
            from
                public.device
        ),
        'agent RLS'
    );

do $ $ begin begin perform public.list_devices();

raise exception 'Agent list accepted';

exception
when insufficient_privilege then null;

end;

end $ $;

select
    set_config(
        'request.jwt.claims',
        '{"sub":"ff000000-0000-4000-8000-000000000003","role":"authenticated"}',
        true
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 0
            from
                public.device
        ),
        'inactive RLS'
    );

select
    set_config(
        'request.jwt.claims',
        '{"sub":"ff000000-0000-4000-8000-000000000005","role":"authenticated"}',
        true
    );

select
    pg_temp.check_result(
        (
            select
                count(*) = 0
            from
                public.device
        ),
        'TL RLS'
    );

reset role;

select
    pg_temp.check_result(
        not has_function_privilege(
            'anon',
            'public.create_device(text,jsonb)',
            'execute'
        )
        and not has_table_privilege('anon', 'public.device', 'select'),
        'anonymous privileges'
    );

select
    set_config('request.jwt.claims', '{}', true);

-- Failure to append an audit event rolls back the underlying inventory mutation.
create function pg_temp.fail_device_log() returns trigger language plpgsql as $ $ begin if new.metadata ->> 'device_id' = '__DEVICE-2' then raise exception 'Injected audit failure';

end if;

return new;

end $ $;

create trigger test_fail_device_log before
insert
    on public.system_log for each row execute function pg_temp.fail_device_log();

do $ $ declare original jsonb;

begin
select
    to_jsonb(d) into original
from
    public.device d
where
    id = '__DEVICE-2';

begin perform public.update_device(
    '__device_manager',
    '__DEVICE-2',
    original,
(original - 'bundle_id') || '{"brand":"Should rollback"}'
);

raise exception 'Expected audit failure';

exception
when raise_exception then if sqlerrm <> 'Injected audit failure' then raise;

end if;

end;

perform pg_temp.check_result(
    (
        select
            brand = 'Test'
        from
            public.device
        where
            id = '__DEVICE-2'
    ),
    'audit failure rolls back device'
);

perform pg_temp.check_result(
    not exists(
        select
            1
        from
            private.user_audit_context
    ),
    'failed RPC leaves no attribution'
);

end $ $;

drop trigger test_fail_device_log on public.system_log;

-- Deleting an assigned asset preserves the bundle and records its former assignment.
select
    public.delete_device(
        '__device_manager',
        '__DEVICE-1',
(
            select
                to_jsonb(d)
            from
                public.device d
            where
                id = '__DEVICE-1'
        )
    );

select
    pg_temp.check_result(
        exists(
            select
                1
            from
                public.bundle
            where
                id = 'ff000000-0000-4000-8000-000000000010'
        ),
        'delete preserves bundle'
    );

select
    pg_temp.check_result(
        exists(
            select
                1
            from
                public.system_log
            where
                type = 'DEVICE_DELETED'
                and metadata ->> 'device_id' = '__DEVICE-1'
                and metadata -> 'changes' -> 'bundle_id' ->> 'old' = 'ff000000-0000-4000-8000-000000000010'
        ),
        'delete audit preserves old assignment'
    );

-- Shared helper regression: user provisioning and manager edits keep their sources.
select
    private.set_audit_context('__device_manager', null, 'users-management');

update
    public."user"
set
    name = 'Updated device agent'
where
    id = '__device_agent';

select
    private.restore_audit_context(null);

select
    pg_temp.check_result(
        exists(
            select
                1
            from
                public.system_log
            where
                type = 'USER_UPDATED'
                and metadata ->> 'user_id' = '__device_agent'
                and metadata ->> 'actor_id' = '__device_manager'
                and metadata ->> 'source' = 'users-management'
        ),
        'user audit regression'
    );

select
    private.set_audit_context(null, null, 'provisioning');

select
    private.restore_audit_context(null);

select
    pg_temp.check_result(
        not exists(
            select
                1
            from
                private.user_audit_context
        ),
        'final context isolation'
    );

rollback;