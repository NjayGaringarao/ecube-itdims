-- Aggregate bundle and relationship changes into one transactional event per bundle.
create function private.capture_bundle_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_application_restore_batch() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_table_name = 'bundle' then
    perform private.queue_bundle_audit(
      case when tg_op = 'DELETE' then old.id else new.id end,
      tg_op = 'INSERT'
    );
  else
    if tg_op <> 'INSERT' then perform private.queue_bundle_audit(old.bundle_id); end if;
    if tg_op <> 'DELETE' then perform private.queue_bundle_audit(new.bundle_id); end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

create function private.flush_bundle_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  item record;
  after_value jsonb;
  event public.system_log_type_enum;
begin
  if private.is_application_restore_batch() then return null; end if;

  for item in
    delete from private.bundle_audit_pending
    where transaction_id = txid_current()
      and backend_id = pg_backend_pid()
    returning *
  loop
    after_value := private.bundle_snapshot(item.bundle_id);
    if item.before_value is not distinct from after_value then continue; end if;
    event := case
      when item.before_value is null then 'BUNDLE_CREATED'
      when after_value is null then 'BUNDLE_DELETED'
      else 'BUNDLE_UPDATED'
    end;
    insert into public.system_log(title, type, metadata)
    values (
      case event when 'BUNDLE_CREATED' then 'Bundle created'
        when 'BUNDLE_DELETED' then 'Bundle deleted' else 'Bundle updated' end,
      event,
      item.attribution || jsonb_build_object(
        'bundle_id', item.bundle_id,
        'stage', 'bundle',
        'old', item.before_value,
        'new', after_value
      )
    );
  end loop;
  return null;
end
$$;

create trigger a_capture_bundle before
insert
  or
update
  or delete on public.bundle for each row execute function private.capture_bundle_audit();

create trigger a_capture_membership before
insert
  or
update
  or delete on public.user_bundle for each row execute function private.capture_bundle_audit();

create trigger a_capture_device_assignment before
insert
  or
update
  of bundle_id
  or delete on public.device for each row execute function private.capture_bundle_audit();

create constraint trigger flush_bundle_audit
after
insert
  or
update
  or delete on public.bundle deferrable initially deferred for each row execute function private.flush_bundle_audit();

create constraint trigger flush_membership_audit
after
insert
  or
update
  or delete on public.user_bundle deferrable initially deferred for each row execute function private.flush_bundle_audit();

create constraint trigger flush_assignment_audit
after
insert
  or
update
  or delete on public.device deferrable initially deferred for each row execute function private.flush_bundle_audit();

revoke all on function private.capture_bundle_audit(),
private.flush_bundle_audit()
from
  public,
  anon,
  authenticated,
  service_role;

-- Also drain before-images captured by INSERT ... ON CONFLICT DO NOTHING.
create constraint trigger flush_pending_bundle_audit
after
insert
  on private.bundle_audit_pending deferrable initially deferred for each row execute function private.flush_bundle_audit();