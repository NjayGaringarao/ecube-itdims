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

revoke all on function private.check_deployment_occupied() from public, anon, authenticated;
