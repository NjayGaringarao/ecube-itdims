-- Protect record identities, maintain bundle timestamps, enforce occupied deployments, and keep system logs append-only.
-- Reject changes to primary keys and the user Auth identity.
create function private.protect_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id then raise exception 'Primary keys are immutable'; end if;
  if tg_table_name = 'user' then
    if to_jsonb(new)->'auth_id' is distinct from to_jsonb(old)->'auth_id' then
      raise exception 'Auth identity is immutable';
    end if;
  end if;
  return new;
end $$;
do $$
declare table_name text;
begin
  foreach table_name in array array['user','file','room','deployment','bundle','user_bundle','device','system_log'] loop
    execute format('create trigger protect_identity before update on public.%I for each row execute function private.protect_identity()', table_name);
  end loop;
end $$;

-- Refresh the bundle update timestamp while preserving its creation timestamp.
create function private.touch_bundle() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.created_at := old.created_at;
  return new;
end $$;
create trigger touch_bundle before update on public.bundle for each row execute function private.touch_bundle();

-- Refresh timestamps on bundles affected by user or device membership changes.
create function private.touch_membership_bundle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then update public.bundle set updated_at = clock_timestamp() where id = old.bundle_id; end if;
  if tg_op <> 'DELETE' then update public.bundle set updated_at = clock_timestamp() where id = new.bundle_id; end if;
  return null;
end $$;
create trigger user_membership_touch after insert or update or delete on public.user_bundle for each row execute function private.touch_membership_bundle();
create trigger device_membership_touch after insert or update of bundle_id or delete on public.device for each row execute function private.touch_membership_bundle();

-- Reject any deployment left without a bundle when deferred constraints are checked.
create function private.check_deployment_occupied() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if tg_table_name = 'deployment' then target := new.id;
  else target := old.deployment_id;
  end if;
  if target is not null and exists (select 1 from public.deployment where id = target)
    and not exists (select 1 from public.bundle where deployment_id = target) then
    raise exception 'Deployment % must contain exactly one bundle', target using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger deployment_occupied after insert or update on public.deployment
  deferrable initially deferred for each row execute function private.check_deployment_occupied();
create constraint trigger bundle_keeps_deployment_occupied after update or delete on public.bundle
  deferrable initially deferred for each row execute function private.check_deployment_occupied();

-- Reject updates and deletions of existing system log records.
create function private.reject_log_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'System logs are append-only'; end $$;
create trigger system_log_append_only before update or delete on public.system_log for each row execute function private.reject_log_mutation();

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.actor_id(), private.can_manage_users() to authenticated, service_role;
