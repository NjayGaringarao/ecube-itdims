-- Backend-only transaction entry points. Client grants await the role matrix.
-- The trusted server must authorize the operation and derive actor from session.
create function private.write_log(p_actor text, p_title text, p_type public.system_log_type_enum, p_metadata jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public."user" where id = p_actor and status = 'ACTIVE') then
    raise exception 'An active actor is required' using errcode = '42501';
  end if;
  insert into public.system_log(title, type, metadata)
    values (p_title, p_type, p_metadata || jsonb_build_object('actor_id', p_actor));
end $$;

create function public.save_bundle(
  p_actor text, p_name text, p_user_ids text[], p_device_ids text[],
  p_id uuid default null, p_expected_updated_at timestamptz default null
) returns uuid language plpgsql set search_path = '' as $$
declare target uuid; previous public.bundle; item text;
begin
  if p_user_ids is null or p_device_ids is null then raise exception 'Membership arrays are required'; end if;
  if p_id is null then
    insert into public.bundle(name) values (p_name) returning id into target;
  else
    select * into strict previous from public.bundle where id = p_id for update;
    if p_expected_updated_at is null or previous.updated_at <> p_expected_updated_at then
      raise exception 'Bundle changed; reload before saving' using errcode = '40001';
    end if;
    target := p_id;
    update public.bundle set name = p_name where id = target;
  end if;
  -- Deterministic locks serialize competing device assignments.
  perform id from public.device where bundle_id = target or id = any(p_device_ids) order by id for update;
  foreach item in array p_device_ids loop
    if not exists (select 1 from public.device where id = item and (bundle_id is null or bundle_id = target)) then
      raise exception 'Device % is missing or assigned elsewhere', item;
    end if;
  end loop;
  delete from public.user_bundle where bundle_id = target and not (user_id = any(p_user_ids));
  insert into public.user_bundle(user_id, bundle_id)
    select distinct unnest(p_user_ids), target on conflict (user_id, bundle_id) do nothing;
  update public.device set bundle_id = null where bundle_id = target and not (id = any(p_device_ids));
  update public.device set bundle_id = target where id = any(p_device_ids) and bundle_id is distinct from target;
  perform private.write_log(p_actor, case when p_id is null then 'Bundle created' else 'Bundle updated' end,
    case when p_id is null then 'BUNDLE_CREATED'::public.system_log_type_enum else 'BUNDLE_UPDATED'::public.system_log_type_enum end,
    jsonb_build_object('bundle_id', target));
  return target;
end $$;

create function public.place_bundle(p_actor text, p_bundle uuid, p_room uuid, p_name text, p_x integer, p_y integer, p_type public.deployment_type_enum)
returns uuid language plpgsql set search_path = '' as $$
declare target uuid;
begin
  select deployment_id into target from public.bundle where id = p_bundle for update;
  if not found then raise exception 'Bundle not found'; end if;
  if target is not null then raise exception 'Bundle already deployed'; end if;
  insert into public.deployment(room_id, name, coordinate_x, coordinate_y, type)
    values (p_room, p_name, p_x, p_y, p_type) returning id into target;
  update public.bundle set deployment_id = target where id = p_bundle;
  perform private.write_log(p_actor, 'Deployment created', 'DEPLOYMENT_CREATED', jsonb_build_object('deployment_id', target, 'bundle_id', p_bundle));
  return target;
end $$;

create function public.move_deployment(p_actor text, p_id uuid, p_room uuid, p_x integer, p_y integer, p_name text, p_type public.deployment_type_enum)
returns void language plpgsql set search_path = '' as $$
begin
  update public.deployment set room_id = p_room, coordinate_x = p_x, coordinate_y = p_y, name = p_name, type = p_type where id = p_id;
  if not found then raise exception 'Deployment not found'; end if;
  update public.bundle set updated_at = clock_timestamp() where deployment_id = p_id;
  perform private.write_log(p_actor, 'Deployment updated', 'DEPLOYMENT_UPDATED', jsonb_build_object('deployment_id', p_id));
end $$;

create function public.swap_deployments(p_actor text, p_first uuid, p_second uuid)
returns void language plpgsql set search_path = '' as $$
declare first_row public.deployment; second_row public.deployment;
begin
  if p_first = p_second then raise exception 'Two distinct deployments are required'; end if;
  perform id from public.deployment where id in (p_first, p_second) order by id for update;
  select * into strict first_row from public.deployment where id = p_first;
  select * into strict second_row from public.deployment where id = p_second;
  set constraints public.deployment_cell_unique deferred;
  update public.deployment set room_id = second_row.room_id, coordinate_x = second_row.coordinate_x, coordinate_y = second_row.coordinate_y where id = p_first;
  update public.deployment set room_id = first_row.room_id, coordinate_x = first_row.coordinate_x, coordinate_y = first_row.coordinate_y where id = p_second;
  set constraints public.deployment_cell_unique immediate;
  update public.bundle set updated_at = clock_timestamp() where deployment_id in (p_first, p_second);
  perform private.write_log(p_actor, 'Deployment updated', 'DEPLOYMENT_UPDATED', jsonb_build_object('deployment_id', p_first, 'swapped_with', p_second));
  perform private.write_log(p_actor, 'Deployment updated', 'DEPLOYMENT_UPDATED', jsonb_build_object('deployment_id', p_second, 'swapped_with', p_first));
end $$;

create function public.remove_bundle_deployment(p_actor text, p_bundle uuid)
returns void language plpgsql set search_path = '' as $$
declare target uuid;
begin
  select deployment_id into target from public.bundle where id = p_bundle for update;
  if not found then raise exception 'Bundle not found'; end if;
  if target is null then return; end if;
  update public.bundle set deployment_id = null where id = p_bundle;
  delete from public.deployment where id = target;
  perform private.write_log(p_actor, 'Deployment deleted', 'DEPLOYMENT_DELETED', jsonb_build_object('deployment_id', target, 'bundle_id', p_bundle));
end $$;

create function public.delete_bundle(p_actor text, p_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.remove_bundle_deployment(p_actor, p_id);
  delete from public.bundle where id = p_id;
  perform private.write_log(p_actor, 'Bundle deleted', 'BUNDLE_DELETED', jsonb_build_object('bundle_id', p_id));
end $$;

revoke all on function private.write_log(text,text,public.system_log_type_enum,jsonb) from public, anon, authenticated;
grant execute on function private.write_log(text,text,public.system_log_type_enum,jsonb) to service_role;
revoke all on function public.save_bundle(text,text,text[],text[],uuid,timestamptz), public.place_bundle(text,uuid,uuid,text,integer,integer,public.deployment_type_enum), public.move_deployment(text,uuid,uuid,integer,integer,text,public.deployment_type_enum), public.swap_deployments(text,uuid,uuid), public.remove_bundle_deployment(text,uuid), public.delete_bundle(text,uuid) from public, anon, authenticated;
grant execute on function public.save_bundle(text,text,text[],text[],uuid,timestamptz), public.place_bundle(text,uuid,uuid,text,integer,integer,public.deployment_type_enum), public.move_deployment(text,uuid,uuid,integer,integer,text,public.deployment_type_enum), public.swap_deployments(text,uuid,uuid), public.remove_bundle_deployment(text,uuid), public.delete_bundle(text,uuid) to service_role;
