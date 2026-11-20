-- Rollback-only Files checks: purpose constraints, non-image metadata, and cleanup retries.
\set ON_ERROR_STOP on
begin;
create function pg_temp.check_result(ok boolean,message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %',message; end if; end $$;
insert into auth.users(id,email) values('fe090001-0000-4000-8000-000000000001','files-owner@example.invalid');
insert into public."user"(id,auth_id,name,role,status)
values('__files_owner','fe090001-0000-4000-8000-000000000001','File owner','AGENT','ACTIVE');
-- A fixture purpose only; no additional attachment flow or production bucket is introduced.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('__files_documents','__files_documents',false,1024,array['application/pdf']);
create temp table file_upload as
select value->>'path' path,(value->>'id')::uuid id from (
 select public.prepare_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001',
  'guide.pdf','application/pdf',128,'__files_documents','pdf') value
) x;
select pg_temp.check_result((select split_part(path,'/',1)='fe090001-0000-4000-8000-000000000001' from file_upload),'key belongs to verified owner');
set local role service_role;
do $$ begin
 begin perform public.prepare_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001','x.pdf','application/pdf',1025,'__files_documents','pdf');raise exception 'bucket size ignored';exception when invalid_parameter_value then null;end;
 begin perform public.prepare_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001','x.pdf','image/png',128,'__files_documents','png');raise exception 'bucket type ignored';exception when invalid_parameter_value then null;end;
 begin perform public.prepare_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001','x.pdf','application/pdf',128,'__files_documents','../pdf');raise exception 'unsafe extension accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
do $$ begin
 begin perform private.finalize_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001',(select id from file_upload),'{"mime_type":"application/pdf","size_bytes":128}');raise exception 'missing object finalized';exception when invalid_parameter_value then null;end;
end $$;
insert into storage.objects(bucket_id,name) select '__files_documents',path from file_upload;
select private.finalize_file_upload('__files_owner','fe090001-0000-4000-8000-000000000001',(select id from file_upload),'{"mime_type":"application/pdf","size_bytes":128}');
select pg_temp.check_result((select mime_type='application/pdf' from public.file where id=(select id from file_upload)),'general FILE permits non-images');
do $$ begin
 begin update public."user" set picture_file_id=(select id from file_upload) where id='__files_owner';raise exception 'document accepted as picture';exception when check_violation then null;end;
end $$;
select private.schedule_file_cleanup('__files_owner',(select id from file_upload));
select pg_temp.check_result(jsonb_array_length(public.claim_file_cleanup('__files_owner'))=0,'live upload grace retained');
update private.file_lifecycle set available_at=now()-interval '1 second' where id=(select id from file_upload);
create temp table file_claim as select value task from jsonb_array_elements(public.claim_file_cleanup('__files_owner'));
select pg_temp.check_result((select count(*)=1 from file_claim),'unreferenced document claimed');
select public.finish_file_cleanup((task->>'id')::uuid,(task->>'token')::uuid,false) from file_claim;
select pg_temp.check_result(exists(select 1 from public.file where id=(select id from file_upload)),'failed deletion preserves metadata');
update private.file_lifecycle set available_at=now()-interval '1 second' where id=(select id from file_upload);
truncate file_claim;
insert into file_claim select value from jsonb_array_elements(public.claim_file_cleanup('__files_owner'));
do $$ begin
 begin perform public.finish_file_cleanup((select id from file_upload),gen_random_uuid(),true);raise exception 'forged claim accepted';exception when serialization_failure then null;end;
end $$;
select public.finish_file_cleanup((task->>'id')::uuid,(task->>'token')::uuid,true) from file_claim;
select pg_temp.check_result(not exists(select 1 from public.file where id=(select id from file_upload)),'successful deletion removes metadata');
select pg_temp.check_result(not exists(select 1 from private.file_lifecycle where id=(select id from file_upload)),'successful deletion drains lifecycle task');
select pg_temp.check_result(not has_function_privilege('authenticated','public.prepare_file_upload(text,uuid,text,text,bigint,text,text,text)','EXECUTE'),'upload reservation is service-only');
select pg_temp.check_result(not has_function_privilege('service_role','private.finalize_file_upload(text,uuid,uuid,jsonb,text)','EXECUTE'),'finalization is internal to the consumer transaction');
select pg_temp.check_result(not has_function_privilege('authenticated','public.claim_file_cleanup(text)','EXECUTE'),'cleanup claims are privileged');
rollback;
