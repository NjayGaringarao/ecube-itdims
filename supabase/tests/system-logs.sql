-- Rollback-only System Logs read/access/pagination checks and cross-feature audit regressions.
\set ON_ERROR_STOP on
begin;
create function pg_temp.check_result(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %', message; end if; end $$;
insert into auth.users(id,email) values
 ('fe080000-0000-4000-8000-000000000001','bp08-it@example.invalid'),
 ('fe080000-0000-4000-8000-000000000002','bp08-executive@example.invalid'),
 ('fe080000-0000-4000-8000-000000000003','bp08-agent@example.invalid'),
 ('fe080000-0000-4000-8000-000000000004','bp08-tl@example.invalid'),
 ('fe080000-0000-4000-8000-000000000005','bp08-inactive@example.invalid'),
 ('fe080000-0000-4000-8000-000000000006','bp08bootstrap@gmail.com');
insert into public."user"(id,auth_id,name,role,status) values
 ('__bp08_it','fe080000-0000-4000-8000-000000000001','BP08 IT','IT','ACTIVE'),
 ('__bp08_executive','fe080000-0000-4000-8000-000000000002','BP08 Executive','EXECUTIVE','ACTIVE'),
 ('__bp08_agent','fe080000-0000-4000-8000-000000000003','BP08 Agent','AGENT','ACTIVE'),
 ('__bp08_tl','fe080000-0000-4000-8000-000000000004','BP08 TL','TL','ACTIVE'),
 ('__bp08_inactive','fe080000-0000-4000-8000-000000000005','BP08 Inactive','IT','INACTIVE');

-- Read fixtures never leave this transaction. Shared timestamps retain microsecond precision.
insert into public.system_log(id,title,type,metadata,created_at)
select ('fa080000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
 'BP08 fixture event '||lpad(i::text,3,'0'),
 case when i%2=0 then 'DEVICE_CREATED' else 'USER_CREATED' end::public.system_log_type_enum,
 jsonb_build_object('scope','__bp08_read','ordinal',i,'actor_id',null,
  'device_id','DELETED-DEVICE','snapshot_name','Historical device name',
  'nested',jsonb_build_object('values',jsonb_build_array(null,true,i)),
  'needle',case when i=1 then 'deep needle' else '' end,
  'literal',case when i=2 then '100%_owner''s,or(type.eq.USER_CREATED)' else '' end),
 '2026-01-01T00:00:00.123456Z'::timestamptz+(i/4)*interval '1 second'
from generate_series(1,40) i;
create temp table bp08_read_count as select count(*) total from public.system_log;

select set_config('request.jwt.claim.sub','fe080000-0000-4000-8000-000000000001',true);
set local role authenticated;
select pg_temp.check_result((select count(*)=26 from public.list_system_logs('__bp08_read')),'default page bounded at 26');
select pg_temp.check_result((select count(*)=1 from public.list_system_logs('deep needle')),'nested metadata search reaches beyond first page');
select pg_temp.check_result((select count(*)=1 from public.list_system_logs('100%_owner''s,or(type.eq.USER_CREATED)')),'search syntax and wildcard characters are literal');
select pg_temp.check_result((select count(*)=1 from public.list_system_logs('fa080000-0000-4000-8000-000000000001')),'UUID search');
select pg_temp.check_result((select count(*)=20 from public.list_system_logs('__bp08_read','DEVICE_CREATED','date-desc',null,null,100)),'event type filters full dataset');
select pg_temp.check_result((select count(*)=0 from public.list_system_logs('__bp08_read','DEVICE_DELETED')),'absent type gives an empty result');
select pg_temp.check_result((select bool_and(type='DEVICE_CREATED') from public.list_system_logs('device created')),'formatted type is searchable');
select pg_temp.check_result((select count(*)=0 from public.list_system_logs('__bp08_missing')),'empty search result');

do $$ begin
 begin perform public.list_system_logs(repeat('x',121)); raise exception 'long query accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('',null,'invalid'); raise exception 'invalid order accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('',null,'date-desc',now(),null); raise exception 'partial cursor accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('',null,'date-desc','infinity',gen_random_uuid()); raise exception 'infinite cursor accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('',null,'date-desc',null,null,101); raise exception 'unbounded page accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('',null,'date-desc',null,null,0); raise exception 'zero page accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.list_system_logs('', 'UNKNOWN'::public.system_log_type_enum); raise exception 'invalid enum accepted'; exception when invalid_text_representation then null; end;
 begin perform public.list_system_logs('',null,'date-desc',now(),'bad-uuid'::uuid); raise exception 'invalid ID accepted'; exception when invalid_text_representation then null; end;
end $$;
reset role;
create temp table bp08_desc_first as select * from public.list_system_logs('__bp08_read',null,'date-desc',null,null,25);
create temp table bp08_desc_next as
select l.* from (select created_at,id from bp08_desc_first order by created_at,id limit 1) c,
lateral public.list_system_logs('__bp08_read',null,'date-desc',c.created_at,c.id,25) l;
select pg_temp.check_result((select count(*)=15 from bp08_desc_next),'descending final page');
select pg_temp.check_result(not exists(select 1 from bp08_desc_first a join bp08_desc_next b using(id)),'descending timestamp ties do not duplicate');
select pg_temp.check_result((select count(distinct id)=40 from (select id from bp08_desc_first union all select id from bp08_desc_next) x),'descending pagination has no gaps');
select pg_temp.check_result((select extract(microseconds from created_at)::integer%1000000=123456 from bp08_desc_next limit 1),'cursor timestamp precision retained');
create temp table bp08_asc_first as select * from public.list_system_logs('__bp08_read',null,'date-asc',null,null,25);
create temp table bp08_asc_next as
select l.* from (select created_at,id from bp08_asc_first order by created_at desc,id desc limit 1) c,
lateral public.list_system_logs('__bp08_read',null,'date-asc',c.created_at,c.id,25) l;
select pg_temp.check_result((select count(distinct id)=40 from (select id from bp08_asc_first union all select id from bp08_asc_next) x),'ascending pagination has no gaps');
select pg_temp.check_result((select count(*)=0 from (select created_at,id from bp08_asc_next order by created_at desc,id desc limit 1) c,
 lateral public.list_system_logs('__bp08_read',null,'date-asc',c.created_at,c.id,25)),'end cursor is empty');

-- Detail reads do not depend on page membership; null/system actors remain unchanged.
set local role authenticated;
select pg_temp.check_result((select count(*)=1 from public.system_log where id='fa080000-0000-4000-8000-000000000001'),'authorized independent detail');
select pg_temp.check_result((select metadata->'actor_id'='null'::jsonb and metadata->>'device_id'='DELETED-DEVICE' from public.system_log where id='fa080000-0000-4000-8000-000000000001'),'historical system event needs no live entity');
reset role;
select set_config('request.jwt.claim.sub','fe080000-0000-4000-8000-000000000002',true);
set local role authenticated;
select pg_temp.check_result((select count(*)=26 from public.list_system_logs('__bp08_read')),'Executive access');
reset role;

do $$ declare auth_id text; begin
 foreach auth_id in array array['fe080000-0000-4000-8000-000000000003','fe080000-0000-4000-8000-000000000004','fe080000-0000-4000-8000-000000000005',''] loop
  perform set_config('request.jwt.claim.sub',auth_id,true);
  set local role authenticated;
  perform pg_temp.check_result(not exists(select 1 from public.system_log),'nonmanager direct reads return no rows');
  begin perform public.list_system_logs('__bp08_read'); raise exception 'nonmanager RPC accepted'; exception when insufficient_privilege then null; end;
  reset role;
 end loop;
end $$;
set local role anon;
do $$ begin
 begin perform public.list_system_logs(); raise exception 'anonymous RPC accepted'; exception when insufficient_privilege then null; end;
 begin perform * from public.system_log; raise exception 'anonymous table read accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.check_result(not has_table_privilege('authenticated','public.system_log','INSERT')
 and not has_table_privilege('authenticated','public.system_log','UPDATE')
 and not has_table_privilege('authenticated','public.system_log','DELETE'),'viewer has no mutation grants');
select pg_temp.check_result((select count(*)=(select total from bp08_read_count) from public.system_log),'viewing emits no new logs');
select set_config('request.jwt.claim.sub','',true);

-- Profile, device, membership, placement, bootstrap, and credential writers retain their audit behavior.
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'user_id'='__bp08_agent' and type='USER_CREATED' and metadata->'actor_id'='null'::jsonb and metadata->>'source'='manual-sql'),'manual SQL user creation attribution');
update public."user" set status='INACTIVE' where id='__bp08_agent';
select pg_temp.check_result((select count(*)=2 from public.system_log where metadata->>'user_id'='__bp08_agent' and type in ('USER_UPDATED','USER_DISABLED')),'disable emits update plus disabled');
update public."user" set status='ACTIVE' where id='__bp08_agent';
create temp table bp08_before_noop as select count(*) total from public.system_log;
update public."user" set name=name where id='__bp08_agent';
select pg_temp.check_result((select count(*)=(select total from bp08_before_noop) from public.system_log),'profile no-op suppressed');
select public.save_me_profile('__bp08_agent','fe080000-0000-4000-8000-000000000003','{"name":"BP08 Agent","picture_file_id":null}','BP08 Me','keep');
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'user_id'='__bp08_agent' and metadata->>'source'='me' and metadata->>'stage'='profile'),'Me profile is trigger-audited');
select public.begin_me_credentials('__bp08_agent','fe080000-0000-4000-8000-000000000003','fe080000-0000-4000-8000-000000000010','password');
select public.finish_me_credentials('__bp08_agent','fe080000-0000-4000-8000-000000000003','fe080000-0000-4000-8000-000000000010','complete');
select public.finish_me_credentials('__bp08_agent','fe080000-0000-4000-8000-000000000003','fe080000-0000-4000-8000-000000000010','complete');
select pg_temp.check_result((select count(*)=1 from public.system_log where metadata->>'operation_id'='fe080000-0000-4000-8000-000000000010'),'Me credential confirmation deduplicates');
select public.log_credentials('__bp08_it','__bp08_agent','fe080000-0000-4000-8000-000000000011');
select public.log_credentials('__bp08_it','__bp08_agent','fe080000-0000-4000-8000-000000000011');
select pg_temp.check_result((select count(*)=1 from public.system_log where metadata->>'operation_id'='fe080000-0000-4000-8000-000000000011'),'Users credential confirmation deduplicates');
select public.bootrap_user('fe080000-0000-4000-8000-000000000006','{"id":"__bp08_bootstrap","username":"bp08bootstrap","name":"BP08 Bootstrap","role":"AGENT","status":"ACTIVE"}');
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'user_id'='__bp08_bootstrap' and metadata->>'source'='provisioning' and metadata->'actor_id'='null'::jsonb),'bootstrap system attribution');

insert into public.device(id,type,condition,status) values('__bp08_device','PSU','GOOD','INVENTORY');
update public.device set condition='POOR',status='FOR_DISPOSAL' where id='__bp08_device';
select pg_temp.check_result((select count(*)=3 from public.system_log where metadata->>'device_id'='__bp08_device'),'device creation plus update/status events');
update bp08_before_noop set total=(select count(*) from public.system_log);
update public.device set condition=condition where id='__bp08_device';
select pg_temp.check_result((select count(*)=(select total from bp08_before_noop) from public.system_log),'device no-op suppressed');

insert into public.bundle(id,name) values('fe081000-0000-4000-8000-000000000001','__bp08_bundle');
insert into public.user_bundle(user_id,bundle_id) values('__bp08_agent','fe081000-0000-4000-8000-000000000001');
update public.device set bundle_id='fe081000-0000-4000-8000-000000000001' where id='__bp08_device';
set constraints all immediate;
select pg_temp.check_result((select count(*)=1 from public.system_log where metadata->>'bundle_id'='fe081000-0000-4000-8000-000000000001' and type='BUNDLE_CREATED'),'bundle creation aggregates relationship writes');
set constraints all deferred;
update public.bundle set name='__bp08_bundle_edited' where id='fe081000-0000-4000-8000-000000000001';
delete from public.user_bundle where bundle_id='fe081000-0000-4000-8000-000000000001';
insert into public.user_bundle(user_id,bundle_id) values('__bp08_tl','fe081000-0000-4000-8000-000000000001');
set constraints all immediate;
select pg_temp.check_result((select count(*)=1 from public.system_log where metadata->>'bundle_id'='fe081000-0000-4000-8000-000000000001' and type='BUNDLE_UPDATED'),'bundle edits aggregate membership changes');
update bp08_before_noop set total=(select count(*) from public.system_log);
update public.bundle set name=name where id='fe081000-0000-4000-8000-000000000001';
select pg_temp.check_result((select count(*)=(select total from bp08_before_noop) from public.system_log),'timestamp-only bundle update suppressed');

set constraints all deferred;
insert into public.room(id,name) values('fe082000-0000-4000-8000-000000000001','__bp08_room');
insert into public.deployment(id,room_id,name,coordinate_x,coordinate_y,type)
values('fe083000-0000-4000-8000-000000000001','fe082000-0000-4000-8000-000000000001','BP08 Workspace',0,0,'WORKSTATION');
update public.bundle set deployment_id='fe083000-0000-4000-8000-000000000001' where id='fe081000-0000-4000-8000-000000000001';
set constraints all immediate;
update public.deployment set coordinate_x=1 where id='fe083000-0000-4000-8000-000000000001';
set constraints all deferred;
update public.bundle set deployment_id=null where id='fe081000-0000-4000-8000-000000000001';
delete from public.deployment where id='fe083000-0000-4000-8000-000000000001';
set constraints all immediate;
select pg_temp.check_result((select count(*)=3 from public.system_log where metadata->>'deployment_id'='fe083000-0000-4000-8000-000000000001'),'deployment creation/move/removal retained');
delete from public.bundle where id='fe081000-0000-4000-8000-000000000001';
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'bundle_id'='fe081000-0000-4000-8000-000000000001' and type='BUNDLE_DELETED'),'bundle deletion retained');
select pg_temp.check_result((select bundle_id is null from public.device where id='__bp08_device'),'bundle deletion releases device');

create function pg_temp.reject_bp08_audit() returns trigger language plpgsql as $$ begin raise exception 'bp08 audit unavailable'; end $$;
create trigger bp08_fail_log before insert on public.system_log for each row when(new.metadata->>'device_id'='__bp08_device') execute function pg_temp.reject_bp08_audit();
update bp08_before_noop set total=(select count(*) from public.system_log);
do $$ begin
 begin update public.device set condition='NEW' where id='__bp08_device'; raise exception 'audit failure ignored';
 exception when raise_exception then if sqlerrm<>'bp08 audit unavailable' then raise;end if;end;
end $$;
drop trigger bp08_fail_log on public.system_log;
select pg_temp.check_result((select condition='POOR' from public.device where id='__bp08_device'),'audit failure rolls back mutation');
select pg_temp.check_result((select count(*)=(select total from bp08_before_noop) from public.system_log),'audit failure leaves no success event');
delete from public.device where id='__bp08_device';
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'device_id'='__bp08_device' and type='DEVICE_DELETED'),'device deletion retained');
do $$ begin
 begin update public.system_log set title='changed' where id='fa080000-0000-4000-8000-000000000001'; raise exception 'log update accepted'; exception when raise_exception then if sqlerrm<>'System logs are append-only' then raise;end if;end;
 begin delete from public.system_log where id='fa080000-0000-4000-8000-000000000001'; raise exception 'log deletion accepted'; exception when raise_exception then if sqlerrm<>'System logs are append-only' then raise;end if;end;
end $$;
select pg_temp.check_result(not exists(select 1 from public.system_log
 where (metadata->>'user_id' like '__bp08_%' or metadata->>'device_id'='__bp08_device' or metadata->>'bundle_id'='fe081000-0000-4000-8000-000000000001')
 and metadata::text ~* '"(password|password_hash|token|receipt|signed_url)"[[:space:]]*:'),'audit producers exclude secret fields');
rollback;
