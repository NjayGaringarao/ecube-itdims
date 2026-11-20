-- Rollback-only coverage of delegated profile picture lifecycle and access.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check_result(ok boolean, message text) returns void
language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAILED: %', message; end if;
end $$;

insert into auth.users(id, email) values
 ('fb120000-0000-4000-8000-000000000001', 'picture_it@gmail.com'),
 ('fb120000-0000-4000-8000-000000000002', 'picture_exec@gmail.com'),
 ('fb120000-0000-4000-8000-000000000003', 'picture_agent@gmail.com'),
 ('fb120000-0000-4000-8000-000000000004', 'picture_tl@gmail.com'),
 ('fb120000-0000-4000-8000-000000000005', 'picture_inactive@gmail.com');
insert into public."user"(id, auth_id, name, role, status) values
 ('__picture_it', 'fb120000-0000-4000-8000-000000000001', 'Picture IT', 'IT', 'ACTIVE'),
 ('__picture_exec', 'fb120000-0000-4000-8000-000000000002', 'Picture Executive', 'EXECUTIVE', 'ACTIVE'),
 ('__picture_agent', 'fb120000-0000-4000-8000-000000000003', 'Picture Agent', 'AGENT', 'ACTIVE'),
 ('__picture_tl', 'fb120000-0000-4000-8000-000000000004', 'Picture TL', 'TL', 'ACTIVE'),
 ('__picture_inactive', 'fb120000-0000-4000-8000-000000000005', 'Inactive target', 'IT', 'INACTIVE');

create temp table picture_uploads(label text primary key, id uuid, path text);
grant select on picture_uploads to authenticated;
insert into picture_uploads
select label, (reservation->>'id')::uuid, reservation->>'path'
from (values
  ('managed', public.prepare_file_upload(
    '__picture_it', 'fb120000-0000-4000-8000-000000000001', 'managed.png', 'image/png', 128, 'profile-pictures', 'png', '__picture_agent')),
  ('competing', public.prepare_file_upload(
    '__picture_exec', 'fb120000-0000-4000-8000-000000000002', 'competing.png', 'image/png', 128, 'profile-pictures', 'png', '__picture_agent')),
  ('inactive', public.prepare_file_upload(
    '__picture_exec', 'fb120000-0000-4000-8000-000000000002', 'inactive.png', 'image/png', 128, 'profile-pictures', 'png', '__picture_inactive')),
  ('self', public.prepare_file_upload(
    '__picture_agent', 'fb120000-0000-4000-8000-000000000003', 'self.png', 'image/png', 128, 'profile-pictures', 'png'))
) as reservations(label, reservation);

select pg_temp.check_result(
  (select requested_by = '__picture_it' and owner_id = '__picture_agent'
   and split_part(private.file_lifecycle.path, '/', 1) = 'fb120000-0000-4000-8000-000000000003'
   from private.file_lifecycle join picture_uploads using (id) where label = 'managed'),
  'upload binds requester, target, and target folder');
select public.set_file_upload_expiry(
  '__picture_it', 'fb120000-0000-4000-8000-000000000001',
  (select id from picture_uploads where label = 'managed'), now() + interval '5 hours', true);

do $$
declare upload uuid := (select id from picture_uploads where label = 'managed');
begin
  begin
    perform public.get_file_upload('__picture_it', 'fb120000-0000-4000-8000-000000000001', upload);
    raise exception 'self route accepted a managed reservation';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.get_file_upload('__picture_exec', 'fb120000-0000-4000-8000-000000000002', upload, true);
    raise exception 'second manager accessed another requester reservation';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_file_upload_expiry('__picture_exec', 'fb120000-0000-4000-8000-000000000002', upload, now() + interval '5 hours', true);
    raise exception 'foreign requester extended expiry';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.get_file_upload('__picture_it', 'fb120000-0000-4000-8000-000000000002', upload, true);
    raise exception 'forged actor/Auth pair accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.prepare_file_upload('__picture_agent', 'fb120000-0000-4000-8000-000000000003', 'agent.png', 'image/png', 128, 'profile-pictures', 'png', '__picture_tl');
    raise exception 'nonmanager reserved a managed upload';
  exception when insufficient_privilege then null; end;
  begin
    perform public.prepare_file_upload('__picture_inactive', 'fb120000-0000-4000-8000-000000000005', 'inactive.png', 'image/png', 128, 'profile-pictures', 'png', '__picture_tl');
    raise exception 'inactive manager reserved a managed upload';
  exception when insufficient_privilege then null; end;
end $$;

insert into storage.objects(bucket_id, name)
select 'profile-pictures', path from picture_uploads;

do $$ begin
  begin
    perform public.replace_user_picture(
      '__picture_it', 'fb120000-0000-4000-8000-000000000001', '__picture_tl', null,
      (select id from picture_uploads where label = 'managed'),
      '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());
    raise exception 'manager replayed an upload for the wrong target';
  exception when invalid_parameter_value then null; end;
end $$;

select public.replace_user_picture(
  '__picture_it', 'fb120000-0000-4000-8000-000000000001', '__picture_agent', null,
  (select id from picture_uploads where label = 'managed'),
  '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());

select pg_temp.check_result(
  (select uploaded_by = '__picture_it' from public.file join picture_uploads using (id) where label = 'managed'),
  'actual administrator is the uploader');
select pg_temp.check_result(
  exists(select 1 from public.system_log
    where type = 'USER_UPDATED' and metadata->>'source' = 'users-management'
      and metadata->>'actor_id' = '__picture_it' and metadata->>'user_id' = '__picture_agent'
      and metadata->'changes'->'picture_file_id'->>'new' = (select id::text from picture_uploads where label = 'managed')),
  'audit identifies administrator, target, and picture change');

select set_config('request.jwt.claim.sub', 'fb120000-0000-4000-8000-000000000002', true);
set local role authenticated;
select pg_temp.check_result(
  (select picture_file_id = (select id from picture_uploads where label = 'managed')
   from public.list_users(p_id => '__picture_agent')),
  'manager projection returns current picture');
reset role;

select set_config('request.jwt.claim.sub', 'fb120000-0000-4000-8000-000000000003', true);
set local role authenticated;
select pg_temp.check_result(
  exists(select 1 from public.file f join picture_uploads using (id) where label = 'managed')
  and exists(select 1 from storage.objects o join picture_uploads p on o.name = p.path where label = 'managed'),
  'target can read the metadata and object uploaded by the administrator');
do $$ begin
  begin
    perform public.list_users();
    raise exception 'nonmanager read the Users projection';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', 'fb120000-0000-4000-8000-000000000004', true);
set local role authenticated;
select pg_temp.check_result(
  not exists(select 1 from public.file f join picture_uploads using (id) where label = 'managed')
  and not exists(select 1 from storage.objects o join picture_uploads p on o.name = p.path where label = 'managed'),
  'unrelated user cannot read managed picture data');
reset role;

select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  begin
    perform public.replace_user_picture(
      '__picture_exec', 'fb120000-0000-4000-8000-000000000002', '__picture_agent', null,
      (select id from picture_uploads where label = 'competing'),
      '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());
    raise exception 'stale picture replaced the current picture';
  exception when serialization_failure then null; end;
end $$;

create function pg_temp.reject_picture_log() returns trigger
language plpgsql as $$
begin raise exception 'picture audit unavailable'; end $$;
create trigger picture_fail_log before insert on public.system_log
for each row when (new.metadata->>'user_id' = '__picture_inactive')
execute function pg_temp.reject_picture_log();
do $$ begin
  begin
    perform public.replace_user_picture(
      '__picture_exec', 'fb120000-0000-4000-8000-000000000002', '__picture_inactive', null,
      (select id from picture_uploads where label = 'inactive'),
      '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());
    raise exception 'picture audit failure ignored';
  exception when raise_exception then
    if sqlerrm <> 'picture audit unavailable' then raise; end if;
  end;
end $$;
drop trigger picture_fail_log on public.system_log;
select pg_temp.check_result(
  not exists(select 1 from public.file join picture_uploads using (id) where label = 'inactive')
  and (select picture_file_id is null from public."user" where id = '__picture_inactive'),
  'audit failure rolls back metadata and reference');

select public.replace_user_picture(
  '__picture_exec', 'fb120000-0000-4000-8000-000000000002', '__picture_inactive', null,
  (select id from picture_uploads where label = 'inactive'),
  '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());

set local role service_role;
select public.update_profile(
  '__picture_exec', '__picture_inactive',
  '{"name":"Inactive target","role":"IT","status":"INACTIVE"}',
  '{"name":"Renamed target","role":"IT","status":"INACTIVE"}',
  gen_random_uuid());
reset role;
select pg_temp.check_result(
  (select name = 'Renamed target' and picture_file_id = (select id from picture_uploads where label = 'inactive')
   from public."user" where id = '__picture_inactive'),
  'account save uses the private audit context and preserves the picture');

select public.save_me_profile(
  '__picture_agent', 'fb120000-0000-4000-8000-000000000003',
  jsonb_build_object('name', 'Picture Agent', 'picture_file_id', (select id from picture_uploads where label = 'managed')),
  'Picture Agent', 'replace', (select id from picture_uploads where label = 'self'),
  '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());
select pg_temp.check_result(
  (select state = 'cleanup' and owner_id = '__picture_agent' and available_at >= now() + interval '6 hours'
   from private.file_lifecycle join picture_uploads using (id) where label = 'managed'),
  'self replacement schedules prior admin upload under the target and preserves the grace period');

update public."user" set role = 'TL' where id = '__picture_exec';
do $$ begin
  begin
    perform public.get_file_upload('__picture_exec', 'fb120000-0000-4000-8000-000000000002',
      (select id from picture_uploads where label = 'competing'), true);
    raise exception 'demoted manager accessed an in-flight reservation';
  exception when insufficient_privilege then null; end;
  begin
    perform public.replace_user_picture(
      '__picture_exec', 'fb120000-0000-4000-8000-000000000002', '__picture_agent',
      (select id from picture_uploads where label = 'self'),
      (select id from picture_uploads where label = 'competing'),
      '{"mime_type":"image/png","size_bytes":128}', gen_random_uuid());
    raise exception 'demoted manager finalized an upload';
  exception when insufficient_privilege then null; end;
end $$;

update private.file_lifecycle set available_at = now() - interval '1 second'
where id in (select id from picture_uploads where label in ('managed', 'competing'));
select pg_temp.check_result(
  (select count(*) = 2 from jsonb_array_elements(public.claim_file_cleanup('__picture_agent'))),
  'cleanup claims expired displaced and abandoned objects');
select pg_temp.check_result(
  (select state = 'linked' from private.file_lifecycle join picture_uploads using (id) where label = 'self'),
  'current picture remains linked');
select pg_temp.check_result(
  not has_function_privilege('authenticated', 'public.replace_user_picture(text,uuid,text,uuid,uuid,jsonb,uuid)', 'EXECUTE')
  and not has_table_privilege('authenticated', 'public.file', 'INSERT')
  and not has_column_privilege('authenticated', 'public."user"', 'picture_file_id', 'UPDATE'),
  'picture mutations remain behind trusted server operations');
rollback;
