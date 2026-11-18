-- Rollback-only BP07 self-profile, file claim, and credential audit checks.
\set ON_ERROR_STOP on
begin;
create function pg_temp.check_result(ok boolean,message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %',message; end if; end $$;
insert into auth.users(id,email) values
 ('fe090000-0000-4000-8000-000000000001','bp07-self@example.invalid'),
 ('fe090000-0000-4000-8000-000000000002','bp07-other@example.invalid'),
 ('fe090000-0000-4000-8000-000000000003','bp07-inactive@example.invalid');
insert into public."user"(id,auth_id,name,role,status) values
 ('__me_self','fe090000-0000-4000-8000-000000000001','Self Agent','AGENT','ACTIVE'),
 ('__me_other','fe090000-0000-4000-8000-000000000002','Other TL','TL','ACTIVE'),
 ('__me_inactive','fe090000-0000-4000-8000-000000000003','Inactive','AGENT','INACTIVE');
create temp table me_uploads(label text,id uuid,path text);
insert into me_uploads select 'first',(value->>'id')::uuid,value->>'path' from (select public.prepare_file_upload('__me_self','fe090000-0000-4000-8000-000000000001','profile.png','image/png',128,'profile-pictures','png') value) x;
select public.set_file_upload_expiry('__me_self','fe090000-0000-4000-8000-000000000001',(select id from me_uploads where label='first'),now()+interval '6 hours');
select pg_temp.check_result((select available_at>=now()+interval '7 hours' from private.file_lifecycle where id=(select id from me_uploads where label='first')),'actual authorization expiry protects cleanup');
insert into storage.objects(bucket_id,name) select 'profile-pictures',path from me_uploads;
set local role service_role;
do $$ begin
 begin perform public.prepare_file_upload('__me_other','fe090000-0000-4000-8000-000000000001','bad.png','image/png',128,'profile-pictures','png');raise exception 'forged target accepted';exception when insufficient_privilege then null;end;
 begin perform public.prepare_file_upload('__me_inactive','fe090000-0000-4000-8000-000000000003','bad.png','image/png',128,'profile-pictures','png');raise exception 'inactive accepted';exception when insufficient_privilege then null;end;
 begin perform public.prepare_file_upload('__me_self','fe090000-0000-4000-8000-000000000001','big.png','image/png',20971521,'profile-pictures','png');raise exception 'oversized accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
select public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001','{"name":"Self Agent","picture_file_id":null}', 'Saved Agent','replace',(select id from me_uploads where label='first'),'{"mime_type":"image/png","size_bytes":128}',gen_random_uuid());
select pg_temp.check_result((select picture_file_id=(select id from me_uploads where label='first') from public."user" where id='__me_self'),'picture linked');
select pg_temp.check_result(exists(select 1 from public.system_log where metadata->>'user_id'='__me_self' and metadata->>'source'='me' and type='USER_UPDATED'),'self audit attribution');
select pg_temp.check_result((select role='AGENT' and status='ACTIVE' from public."user" where id='__me_self'),'role and status preserved');
select public.save_me_profile('__me_other','fe090000-0000-4000-8000-000000000002','{"name":"Other TL","picture_file_id":null}','Saved TL','keep',null,null,gen_random_uuid());
select pg_temp.check_result((select name='Saved TL' from public."user" where id='__me_other'),'TL self-service is permitted');
do $$ begin
 begin update public."user" set picture_file_id=(select id from me_uploads where label='first') where id='__me_other';raise exception 'foreign file linked';exception when check_violation then null;end;
end $$;
-- A stale form must not detach the newly linked picture.
do $$ begin
 begin perform public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001','{"name":"Self Agent","picture_file_id":null}','Stale','remove',null,null,gen_random_uuid());raise exception 'stale accepted';exception when serialization_failure then null;end;
end $$;
-- Audit insertion failure rolls back profile data.
create function pg_temp.reject_me_log() returns trigger language plpgsql as $$ begin raise exception 'audit unavailable';end $$;
create trigger me_fail_log before insert on public.system_log for each row when(new.metadata->>'source'='me') execute function pg_temp.reject_me_log();
do $$ declare original jsonb;begin
 select jsonb_build_object('name',name,'picture_file_id',picture_file_id) into original from public."user" where id='__me_self';
 begin perform public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001',original,'Should roll back','keep',null,null,gen_random_uuid());raise exception 'audit failure ignored';exception when raise_exception then if sqlerrm<>'audit unavailable' then raise;end if;end;
end $$;
drop trigger me_fail_log on public.system_log;
select pg_temp.check_result((select name='Saved Agent' from public."user" where id='__me_self'),'audit failure rollback');
-- Replace an image, then claim and finish old-file cleanup.
insert into me_uploads select 'second',(value->>'id')::uuid,value->>'path' from (select public.prepare_file_upload('__me_self','fe090000-0000-4000-8000-000000000001','second.png','image/png',128,'profile-pictures','png') value) x;
insert into storage.objects(bucket_id,name) select 'profile-pictures',path from me_uploads where label='second';
-- Files finalization must roll back with a failed profile audit, not commit independently.
create trigger me_fail_log before insert on public.system_log for each row when(new.metadata->>'source'='me') execute function pg_temp.reject_me_log();
do $$ begin
 begin
  perform public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001',
   jsonb_build_object('name','Saved Agent','picture_file_id',(select id from me_uploads where label='first')),
   'Saved Agent','replace',(select id from me_uploads where label='second'),'{"mime_type":"image/png","size_bytes":128}',gen_random_uuid());
  raise exception 'metadata committed despite audit failure';
 exception when raise_exception then if sqlerrm<>'audit unavailable' then raise;end if;end;
end $$;
drop trigger me_fail_log on public.system_log;
select pg_temp.check_result(not exists(select 1 from public.file where id=(select id from me_uploads where label='second')),'failed profile transaction rolls back file metadata');
select pg_temp.check_result((select state='upload' and file_id is null from private.file_lifecycle where id=(select id from me_uploads where label='second')),'failed profile transaction preserves reservation');
select pg_temp.check_result((select picture_file_id=(select id from me_uploads where label='first') from public."user" where id='__me_self'),'failed profile transaction preserves old reference');
select public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001',jsonb_build_object('name','Saved Agent','picture_file_id',(select id from me_uploads where label='first')),'Saved Agent','replace',(select id from me_uploads where label='second'),'{"mime_type":"image/png","size_bytes":128}',gen_random_uuid());
select pg_temp.check_result(jsonb_array_length(public.claim_file_cleanup('__me_self'))=0,'live upload tokens retain old files until expiry');
update private.file_lifecycle set available_at=now()-interval '1 second' where id=(select id from me_uploads where label='first');
create temp table me_claims as select value task from jsonb_array_elements(public.claim_file_cleanup('__me_self'));
select pg_temp.check_result((select count(*)=1 from me_claims),'only unreferenced old picture claimed');
do $$ begin
 begin update public."user" set picture_file_id=(select id from me_uploads where label='first') where id='__me_self';raise exception 'deleting file linked';exception when check_violation then null;end;
end $$;
select public.finish_file_cleanup((task->>'id')::uuid,(task->>'token')::uuid,true) from me_claims;
select pg_temp.check_result(not exists(select 1 from public.file where id=(select id from me_uploads where label='first')),'old metadata removed');
select pg_temp.check_result(exists(select 1 from public.file where id=(select id from me_uploads where label='second')),'active picture retained');
-- Removal is independent of username and schedules cleanup, not an immediate object deletion.
select public.save_me_profile('__me_self','fe090000-0000-4000-8000-000000000001',jsonb_build_object('name','Saved Agent','picture_file_id',(select id from me_uploads where label='second')),'Saved Agent','remove',null,null,gen_random_uuid());
select pg_temp.check_result((select picture_file_id is null from public."user" where id='__me_self'),'picture removed');
-- Expired reservations are collected; valid in-flight reservations are retained.
insert into me_uploads select 'expired',(value->>'id')::uuid,value->>'path' from (select public.prepare_file_upload('__me_self','fe090000-0000-4000-8000-000000000001','expired.png','image/png',128,'profile-pictures','png') value) x;
update private.file_lifecycle set available_at=now()-interval '1 second' where id in(select id from me_uploads where label in ('expired','second'));
select pg_temp.check_result(jsonb_array_length(public.claim_file_cleanup('__me_self'))=2,'removed and abandoned uploads queued');
select public.finish_file_cleanup(id,claim_token,false) from private.file_lifecycle where id=(select id from me_uploads where label='second');
select pg_temp.check_result((select state='cleanup' and available_at>now() from private.file_lifecycle where id=(select id from me_uploads where label='second')),'failed cleanup retained for retry');
select pg_temp.check_result(exists(select 1 from public.file where id=(select id from me_uploads where label='second')),'failed cleanup preserves metadata');
-- Credential writes deduplicate and never need a repeated Auth operation to finish their log.
select pg_temp.check_result(public.begin_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000010','password')='new','credential reserved');
select pg_temp.check_result(public.begin_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000010','password')='pending','repeat cannot write Auth again');
select public.finish_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000010','complete');
select public.finish_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000010','complete');
select pg_temp.check_result((select count(*)=1 from public.system_log where metadata->>'operation_id'='fe090000-0000-4000-8000-000000000010'),'credential audit deduplicated');
select pg_temp.check_result(not has_column_privilege('authenticated','public."user"','name','UPDATE'),'direct profile writes revoked');
select pg_temp.check_result(not has_table_privilege('authenticated','public.file','INSERT'),'direct metadata writes revoked');
select pg_temp.check_result(not has_function_privilege('authenticated','public.save_me_profile(text,uuid,jsonb,text,text,uuid,jsonb,uuid)','EXECUTE'),'finalization is service-only');
select public.begin_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000011','password');
select public.finish_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000011','uncertain');
do $$ begin
 begin perform public.begin_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000012','password');raise exception 'uncertain operation raced';exception when serialization_failure then null;end;
end $$;
update private.me_credentials set expires_at=now()-interval '1 second' where id='fe090000-0000-4000-8000-000000000011';
select pg_temp.check_result(public.begin_me_credentials('__me_self','fe090000-0000-4000-8000-000000000001','fe090000-0000-4000-8000-000000000012','password')='new','expired reservation permits deliberate new operation');
rollback;
