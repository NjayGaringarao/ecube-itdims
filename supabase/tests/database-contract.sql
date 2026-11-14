-- Disposable fixtures inside a rollback-only transaction; never production seeds.
begin;
insert into auth.users(id) values ('ffffffff-ffff-4fff-8fff-ffffffffffff');
insert into public."user"(id, auth_id, name, role) values ('TEST-IT', 'ffffffff-ffff-4fff-8fff-ffffffffffff', 'Test IT', 'IT');
insert into public.room(id,name) values ('ffffffff-ffff-4fff-8fff-fffffffffffe','Contract Test Room');
insert into public.device(id,type,brand,model,serial_no,condition) values ('TEST-D1','MACHINE','Test','Test','TEST-SERIAL','NEW');

do $$
declare a uuid; b uuid; d1 uuid; d2 uuid; stamp timestamptz;
begin
  a := public.save_bundle('TEST-IT','Contract Test A',array['TEST-IT'],array['TEST-D1']);
  b := public.save_bundle('TEST-IT','Contract Test B',array[]::text[],array[]::text[]);
  begin
    perform public.save_bundle('TEST-IT','Should Roll Back',array[]::text[],array['TEST-D1']);
    raise exception 'Expected assignment conflict';
  exception when raise_exception then
    if sqlerrm = 'Expected assignment conflict' then raise; end if;
  end;
  if exists(select 1 from public.bundle where name = 'Should Roll Back') then raise exception 'Partial save survived'; end if;
  begin
    insert into public.user_bundle(user_id,bundle_id) values ('TEST-IT',a);
    raise exception 'Expected duplicate membership';
  exception when unique_violation then null; end;
  begin
    insert into public.device(id,type,brand,model,serial_no,condition) values ('TEST-D2','MOUSE','Test','Test','test-serial','GOOD');
    raise exception 'Expected normalized serial conflict';
  exception when unique_violation then null; end;
  d1 := public.place_bundle('TEST-IT',a,'ffffffff-ffff-4fff-8fff-fffffffffffe','Test A',-1,0,'WORKSTATION');
  d2 := public.place_bundle('TEST-IT',b,'ffffffff-ffff-4fff-8fff-fffffffffffe','Test B',1,0,'NETWORK');
  set constraints all immediate;
  set constraints all deferred;
  perform public.swap_deployments('TEST-IT',d1,d2);
  if not exists(select 1 from public.deployment where id=d1 and coordinate_x=1) then raise exception 'Swap failed'; end if;
  begin
    insert into public.deployment(room_id,name,coordinate_x,coordinate_y,type) values ('ffffffff-ffff-4fff-8fff-fffffffffffe','Orphan',5,5,'NETWORK');
    set constraints all immediate;
    raise exception 'Expected orphan rejection';
  exception when check_violation then null; end;
  select updated_at into stamp from public.bundle where id=a;
  begin
    perform public.save_bundle('TEST-IT','Stale',array[]::text[],array[]::text[],a,stamp - interval '1 second');
    raise exception 'Expected stale edit rejection';
  exception when serialization_failure then null; end;
  perform public.delete_bundle('TEST-IT',a);
  if exists(select 1 from public.deployment where id=d1) then raise exception 'Deployment survived deletion'; end if;
  if exists(select 1 from public.user_bundle where bundle_id=a) then raise exception 'Membership survived deletion'; end if;
  if not exists(select 1 from public.device where id='TEST-D1' and bundle_id is null) then raise exception 'Device was not released'; end if;
  perform public.remove_bundle_deployment('TEST-IT',b);
  set constraints all immediate;
  if exists(select 1 from public.deployment where id=d2) then raise exception 'Detached deployment survived'; end if;
  if not exists(select 1 from public.system_log where type='DEPLOYMENT_DELETED' and metadata->>'actor_id'='TEST-IT') then raise exception 'Missing log'; end if;
  if has_function_privilege('authenticated','public.delete_bundle(text,uuid)','EXECUTE') then raise exception 'Client RPC access leaked'; end if;
  if has_table_privilege('authenticated','public.system_log','INSERT') then raise exception 'Client log writes allowed'; end if;
  if (select file_size_limit from storage.buckets where id='profile-pictures') <> 20971520 then raise exception 'Wrong upload limit'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
set local role authenticated;
do $$ begin
  if (select count(*) from public."user") <> 1 then raise exception 'Self-profile policy failed'; end if;
  if not private.can_manage_users() then raise exception 'IT actor not recognized'; end if;
  begin
    insert into public.system_log(title,type) values ('Forbidden','USER_UPDATED');
    raise exception 'Client log write succeeded';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public."user" set status='INACTIVE' where id='TEST-IT';
set local role authenticated;
do $$ begin
  if exists(select 1 from public."user") then raise exception 'Inactive profile remained accessible'; end if;
  if private.can_manage_users() then raise exception 'Inactive actor retained privileges'; end if;
end $$;
reset role;
rollback;
