-- Record borrow creation and first return within the mutation transaction.
create function private.audit_device_borrow () returns trigger language plpgsql security definer
set
  search_path = '' as $$
declare
  context private.user_audit_context;
  active_row public.device_borrow;
  event_time timestamptz;
  device_snapshot jsonb;
  source_snapshot jsonb;
  receiving_snapshot jsonb;
begin
  if private.is_application_restore_batch() then
    return null;
  end if;

  if tg_op = 'DELETE' then
    active_row := old;
  else
    active_row := new;
  end if;
  event_time := case
    when tg_op = 'DELETE' then greatest(clock_timestamp(), old.created_at)
    else clock_timestamp()
  end;

  select * into context from private.user_audit_context
    where transaction_id = txid_current() and backend_id = pg_backend_pid();

  select jsonb_build_object(
    'id', d.id,
    'type', d.type,
    'brand', d.brand,
    'model', d.model,
    'serial_no', d.serial_no,
    'remarks', d.remarks,
    'condition', d.condition,
    'status', d.status,
    'bundle_id', d.bundle_id
  ) into strict device_snapshot
  from public.device d where d.id = active_row.device_id;

  if active_row.source_bundle_id is not null then
    select jsonb_build_object(
      'id', b.id,
      'name', b.name,
      'members', coalesce((
        select jsonb_agg(
          jsonb_build_object('user_id', u.id, 'user_name', u.name)
          order by u.id
        )
        from public.user_bundle membership
        join public."user" u on u.id = membership.user_id
        where membership.bundle_id = b.id
      ), '[]'::jsonb)
    ) into source_snapshot
    from public.bundle b where b.id = active_row.source_bundle_id;
  end if;

  select jsonb_build_object(
    'id', b.id,
    'name', b.name,
    'members', coalesce((
      select jsonb_agg(
        jsonb_build_object('user_id', u.id, 'user_name', u.name)
        order by u.id
      )
      from public.user_bundle membership
      join public."user" u on u.id = membership.user_id
      where membership.bundle_id = b.id
    ), '[]'::jsonb)
  ) into strict receiving_snapshot
  from public.bundle b where b.id = active_row.receiving_bundle_id;

  insert into public.system_log(title, type, metadata, created_at)
    values (
      case when tg_op = 'INSERT' then 'Borrow created' else 'Borrow returned' end,
      (case when tg_op = 'INSERT' then 'BORROW_CREATED' else 'BORROW_RESOLVED' end)::public.system_log_type_enum,
      jsonb_build_object(
        'borrow_id', active_row.id,
        'request_id', active_row.request_id,
        'device_id', active_row.device_id,
        'device', device_snapshot,
        'source_bundle_id', active_row.source_bundle_id,
        'source_bundle', source_snapshot,
        'receiving_bundle_id', active_row.receiving_bundle_id,
        'receiving_bundle', receiving_snapshot,
        'created_at', active_row.created_at,
        'resolved_at', case when tg_op = 'DELETE' then event_time else null end,
        'event_at', event_time,
        'actor_id', context.actor_id,
        'actor_name', context.actor_name,
        'operation_id', context.operation_id,
        'source', coalesce(context.source, 'manual-sql')
      ),
      event_time
    );
  return null;
end $$;

create trigger audit_device_borrow
after insert or delete on public.device_borrow for each row
execute function private.audit_device_borrow ();

revoke all on function private.audit_device_borrow ()
from
  public,
  anon,
  authenticated,
  service_role;
