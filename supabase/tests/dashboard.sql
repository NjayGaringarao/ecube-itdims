-- Rollback-only dashboard counts, availability, self-membership projection, and access checks.
\set ON_ERROR_STOP on
begin;
create function pg_temp.check_result(ok boolean,message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %',message; end if; end $$;
insert into auth.users(id,email)
select ('fe090100-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'bp09-'||i||'@example.invalid' from generate_series(1,7) i;
insert into public."user"(id,auth_id,name,role,status) values
 ('__bp09_it','fe090100-0000-4000-8000-000000000001','BP09 IT','IT','ACTIVE'),
 ('__bp09_executive','fe090100-0000-4000-8000-000000000002','BP09 Executive','EXECUTIVE','ACTIVE'),
 ('__bp09_agent','fe090100-0000-4000-8000-000000000003','BP09 Agent','AGENT','ACTIVE'),
 ('__bp09_tl','fe090100-0000-4000-8000-000000000004','BP09 TL','TL','ACTIVE'),
 ('__bp09_inactive','fe090100-0000-4000-8000-000000000005','BP09 Inactive','AGENT','INACTIVE'),
 ('__bp09_empty','fe090100-0000-4000-8000-000000000006','BP09 Empty','AGENT','ACTIVE');
insert into public.bundle(id,name)
select ('fb090000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'__bp09_bundle_'||i from generate_series(1,32) i;
insert into public.user_bundle(user_id,bundle_id)
select '__bp09_agent',('fb090000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,30) i;
insert into public.user_bundle(user_id,bundle_id) values
 ('__bp09_tl','fb090000-0000-4000-8000-000000000002'),
 ('__bp09_tl','fb090000-0000-4000-8000-000000000031');
insert into public.room(id,name) values('fc090000-0000-4000-8000-000000000001','__bp09_room');
insert into public.deployment(id,room_id,name,coordinate_x,coordinate_y,type)
values('fd090000-0000-4000-8000-000000000001','fc090000-0000-4000-8000-000000000001','BP09 Workspace',2,3,'WORKSTATION');
update public.bundle set deployment_id='fd090000-0000-4000-8000-000000000001' where id='fb090000-0000-4000-8000-000000000001';
insert into public.device(id,type,condition,status)
select '__bp09_available_'||lpad(i::text,3,'0'),'PSU','GOOD','INVENTORY' from generate_series(1,30) i;
insert into public.device(id,type,brand,model,condition,status,bundle_id) values
 ('__bp09_linked','MACHINE',null,'Assigned model','GOOD','INVENTORY','fb090000-0000-4000-8000-000000000001'),
 ('__bp09_other','MOUSE',null,'Other user device','FAIR','INVENTORY','fb090000-0000-4000-8000-000000000031'),
 ('__bp09_disposal','PSU',null,null,'POOR','FOR_DISPOSAL',null),
 ('__bp09_disposed','PSU',null,null,'POOR','DISPOSED',null),
 ('__bp09_literal_100%_owner''s','KEYBOARD',null,null,'NEW','INVENTORY',null);
set constraints all immediate;
create temp table bp09_audit_count as select count(*) total from public.system_log;

select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000001',true);
set local role authenticated;
select pg_temp.check_result((select count(*)=cardinality(enum_range(null::public.device_type_enum)) from public.available_device_counts()),'all defined device types included');
select pg_temp.check_result(not exists(select 1 from public.available_device_counts() c where c.count<>(select count(*) from public.device d where d.type=c.type and d.bundle_id is null and d.status='INVENTORY' and not exists (select 1 from public.device_borrow x where x.device_id = d.id and x.resolved_at is null))),'counts exactly match availability');
select pg_temp.check_result((select count(*)=26 from public.list_devices('__bp09_available','PSU','INVENTORY','available')),'bounded available device list');
select pg_temp.check_result((select count(*)=5 from public.list_devices('__bp09_available','PSU','INVENTORY','available','__bp09_available_025')),'available device final page');
select pg_temp.check_result((select count(*)=0 from public.list_devices('__bp09_linked',null,'INVENTORY','available')),'bundled devices excluded');
select pg_temp.check_result((select count(*)=0 from public.list_devices('__bp09_disposal',null,'INVENTORY','available')),'for-disposal devices excluded');
select pg_temp.check_result((select count(*)=0 from public.list_devices('__bp09_disposed',null,'INVENTORY','available')),'disposed devices excluded');
select pg_temp.check_result((select count(*)=1 from public.list_devices('100%_owner''s','KEYBOARD','INVENTORY','available')),'available search uses literal text');
reset role;
select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000002',true);
set local role authenticated;
select pg_temp.check_result(exists(select 1 from public.available_device_counts()),'Executive counts access');
reset role;

select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000003',true);
set local role authenticated;
select pg_temp.check_result((select count(*)=26 from public.list_my_bundles()),'own bundle page bounded');
select pg_temp.check_result((select count(*)=5 from public.list_my_bundles('fb090000-0000-4000-8000-000000000025')),'own bundle cursor');
select pg_temp.check_result(not exists(select 1 from public.list_my_bundles(null,100) where id in ('fb090000-0000-4000-8000-000000000031','fb090000-0000-4000-8000-000000000032')),'other users and unassigned bundles excluded');
select pg_temp.check_result((select count(*)=0 from public.list_my_bundles('fb090000-0000-4000-8000-000000000031')),'foreign cursor cannot widen ownership');
select pg_temp.check_result((select devices->0->>'id'='__bp09_linked' and devices->0->'brand'='null'::jsonb
 and deployment->>'room_name'='__bp09_room' and deployment->>'coordinate_x'='2' and deployment->>'coordinate_y'='3'
 from public.list_my_bundles() where id='fb090000-0000-4000-8000-000000000001'),'owned devices and deployment projection');
select pg_temp.check_result((select devices='[]'::jsonb and deployment is null from public.list_my_bundles() where id='fb090000-0000-4000-8000-000000000002'),'empty and undeployed bundle supported');
select pg_temp.check_result(not exists(select 1 from public.device) and not exists(select 1 from public.bundle)
 and not exists(select 1 from public.deployment) and not exists(select 1 from public.user_bundle),'self projection does not grant management-table reads');
do $$ begin
 begin perform public.available_device_counts(); raise exception 'Agent inventory counts accepted'; exception when insufficient_privilege then null; end;
 begin perform public.list_devices(); raise exception 'Agent inventory list accepted'; exception when insufficient_privilege then null; end;
 begin perform public.list_my_bundles(null,101); raise exception 'unbounded self page accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000004',true);
set local role authenticated;
select pg_temp.check_result((select count(*)=2 from public.list_my_bundles()),'TL own and shared bundles');
select pg_temp.check_result((select count(*)=0 from public.list_my_bundles() where id='fb090000-0000-4000-8000-000000000001'),'TL cannot read Agent private bundle');
do $$ begin
 begin perform public.available_device_counts(); raise exception 'TL inventory counts accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000006',true);
set local role authenticated;
select pg_temp.check_result(not exists(select 1 from public.list_my_bundles()),'unlinked user empty dashboard');
reset role;
do $$ declare auth_id text; begin
 foreach auth_id in array array['fe090100-0000-4000-8000-000000000005','fe090100-0000-4000-8000-000000000007',''] loop
  perform set_config('request.jwt.claim.sub',auth_id,true);
  set local role authenticated;
  begin perform public.list_my_bundles(); raise exception 'inactive/missing session self read accepted'; exception when insufficient_privilege then null; end;
  begin perform public.available_device_counts(); raise exception 'inactive/missing session counts accepted'; exception when insufficient_privilege then null; end;
  reset role;
 end loop;
end $$;
set local role anon;
do $$ begin
 begin perform public.list_my_bundles(); raise exception 'anonymous self read accepted'; exception when insufficient_privilege then null; end;
 begin perform public.available_device_counts(); raise exception 'anonymous counts accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.check_result((select count(*)=(select total from bp09_audit_count) from public.system_log),'dashboard reads emit no audit events');
select pg_temp.check_result(not has_table_privilege('authenticated','public.user_bundle','INSERT')
 and not has_table_privilege('authenticated','public.device','UPDATE'),'dashboard remains read-only');

-- Subsequent reads reconcile membership, device availability, and deployment changes.
select set_config('request.jwt.claim.sub','',true);
delete from public.user_bundle where user_id='__bp09_agent' and bundle_id='fb090000-0000-4000-8000-000000000001';
update public.device set bundle_id='fb090000-0000-4000-8000-000000000002' where id='__bp09_available_001';
select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000003',true);
set local role authenticated;
select pg_temp.check_result(not exists(select 1 from public.list_my_bundles() where id='fb090000-0000-4000-8000-000000000001'),'removed membership immediately excluded');
select pg_temp.check_result((select devices->0->>'id'='__bp09_available_001' from public.list_my_bundles() where id='fb090000-0000-4000-8000-000000000002'),'new linked device reflected');
reset role;
select set_config('request.jwt.claim.sub','fe090100-0000-4000-8000-000000000001',true);
set local role authenticated;
select pg_temp.check_result(not exists(select 1 from public.list_devices('__bp09_available_001','PSU','INVENTORY','available')),'assignment removes availability');
reset role;
rollback;
