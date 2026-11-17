-- Provision one undeployed bundle atomically; matching reruns preserve existing records and placements.
create function public.bootstrap_bundle(p_values jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target public.bundle;
  users text[];
  devices text[];
  previous jsonb;
begin
  if jsonb_typeof(p_values) is distinct from 'object'
    or exists (select 1 from jsonb_object_keys(p_values) k where k not in ('name', 'user_ids', 'device_ids'))
    or jsonb_typeof(p_values->'name') is distinct from 'string'
    or nullif(btrim(p_values->>'name'), '') is null
    or length(p_values->>'name') > 120
    or jsonb_typeof(p_values->'user_ids') is distinct from 'array'
    or jsonb_typeof(p_values->'device_ids') is distinct from 'array' then
    raise exception 'Invalid bundle input' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements((p_values->'user_ids') || (p_values->'device_ids')) x
    where jsonb_typeof(x) <> 'string' or nullif(btrim(x #>> '{}'), '') is null
      or x #>> '{}' <> btrim(x #>> '{}') or length(x #>> '{}') > 120
  ) then
    raise exception 'Invalid assignment IDs' using errcode = '22023';
  end if;
  users := array(select jsonb_array_elements_text(p_values->'user_ids') order by 1);
  devices := array(select jsonb_array_elements_text(p_values->'device_ids') order by 1);
  if cardinality(users) <> (select count(distinct x) from unnest(users) x)
    or cardinality(devices) <> (select count(distinct x) from unnest(devices) x) then
    raise exception 'Duplicate assignment IDs' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(724061);
  select * into target from public.bundle where lower(name) = lower(btrim(p_values->>'name')) for update;
  if found then
    if users is distinct from array(select user_id from public.user_bundle where bundle_id = target.id order by user_id)
      or devices is distinct from array(select id from public.device where bundle_id = target.id order by id) then
      raise exception 'Existing bundle differs; no changes made' using errcode = '23505';
    end if;
    return jsonb_build_object('id', target.id, 'created', false);
  end if;

  previous := private.set_audit_context(null, gen_random_uuid(), 'bundles-bootstrap');
  insert into public.bundle(name) values (btrim(p_values->>'name')) returning * into target;
  perform private.save_bundle(target.id, target.name, users, devices);
  perform private.restore_audit_context(previous);
  return jsonb_build_object('id', target.id, 'created', true);
end $$;

revoke all on function public.bootstrap_bundle(jsonb) from public, anon, authenticated;
grant execute on function public.bootstrap_bundle(jsonb) to service_role;
