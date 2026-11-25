\set ON_ERROR_STOP on

begin;

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000001', 'sticker-it@example.test'),
  ('10000000-0000-0000-0000-000000000002', 'sticker-exec@example.test'),
  ('10000000-0000-0000-0000-000000000003', 'sticker-tl@example.test');

insert into public."user" (id, auth_id, role, name, status)
values
  ('STICKER-IT', '10000000-0000-0000-0000-000000000001', 'IT', 'Nino Administrator', 'ACTIVE'),
  ('STICKER-EXEC', '10000000-0000-0000-0000-000000000002', 'EXECUTIVE', 'Ashley Executive', 'ACTIVE'),
  ('STICKER-TL', '10000000-0000-0000-0000-000000000003', 'TL', 'Carlo   Team Leader', 'ACTIVE');

insert into public.bundle (id, name)
values ('20000000-0000-0000-0000-000000000001', 'TEST-PC01');

insert into public.user_bundle (id, user_id, bundle_id)
values (
  '30000000-0000-0000-0000-000000000001',
  'STICKER-TL',
  '20000000-0000-0000-0000-000000000001'
);

insert into public.device (id, bundle_id, type, brand, model, serial_no, condition, status)
values
  ('STICKER-M-1', '20000000-0000-0000-0000-000000000001', 'MACHINE', 'Test', 'Machine', 'SM1', 'GOOD', 'INVENTORY'),
  ('STICKER-MS-1', '20000000-0000-0000-0000-000000000001', 'MOUSE', 'Test', 'Mouse', 'SMS1', 'GOOD', 'INVENTORY'),
  ('STICKER-CH-1', null, 'CHAIR', 'Test', 'Chair', 'SCH1', 'GOOD', 'INVENTORY');

do $$
begin
  if has_table_privilege('authenticated', 'public.sticker_print_candidate', 'select')
    or has_table_privilege('authenticated', 'public.sticker_print_candidate', 'insert') then
    raise exception 'authenticated must not access the print candidate directly';
  end if;

  begin
    perform public.add_print_candidates('STICKER-TL', array['STICKER-M-1']);
    raise exception 'TL candidate mutation unexpectedly succeeded';
  exception when sqlstate '42501' then null;
  end;

  begin
    perform public.add_print_candidates(
      'STICKER-IT',
      array['STICKER-M-1', 'STICKER-M-1']
    );
    raise exception 'duplicate device IDs unexpectedly succeeded';
  exception when sqlstate '22023' then null;
  end;
end $$;

do $$
declare
  result jsonb;
  workspace jsonb;
  machine jsonb;
  mouse jsonb;
  chair jsonb;
begin
  result := public.add_print_candidates(
    'STICKER-IT',
    array['STICKER-M-1', 'STICKER-MS-1', 'STICKER-CH-1']
  );
  if jsonb_array_length(result -> 'added') <> 3
    or jsonb_array_length(result -> 'existing') <> 0 then
    raise exception 'initial add result is incorrect: %', result;
  end if;

  result := public.add_print_candidates(
    'STICKER-EXEC',
    array['STICKER-M-1', 'STICKER-MS-1']
  );
  if jsonb_array_length(result -> 'added') <> 0
    or jsonb_array_length(result -> 'existing') <> 2 then
    raise exception 'idempotent add result is incorrect: %', result;
  end if;

  workspace := public.list_print_candidates('STICKER-IT');
  if (workspace ->> 'total')::integer <> 3 then
    raise exception 'candidate total is incorrect: %', workspace;
  end if;
  select item into machine
  from jsonb_array_elements(workspace -> 'items') item
  where item ->> 'device_id' = 'STICKER-M-1';
  select item into mouse
  from jsonb_array_elements(workspace -> 'items') item
  where item ->> 'device_id' = 'STICKER-MS-1';
  select item into chair
  from jsonb_array_elements(workspace -> 'items') item
  where item ->> 'device_id' = 'STICKER-CH-1';

  if machine ->> 'template' <> 'SURFACE'
    or machine ->> 'bundle_name' <> 'TEST-PC01'
    or machine ->> 'user_label' <> 'Carlo Team Leader' then
    raise exception 'official machine identity is incorrect: %', machine;
  end if;
  if mouse ->> 'template' <> 'WIRE' then
    raise exception 'mouse must use Wire: %', mouse;
  end if;
  if chair ->> 'template' <> 'SURFACE'
    or chair ->> 'bundle_name' <> 'UNASSIGNED'
    or chair -> 'user_label' <> 'null'::jsonb then
    raise exception 'unassigned chair identity is incorrect: %', chair;
  end if;

  workspace := public.list_print_candidates('STICKER-IT', ' test-pc01 ', p_limit => 1);
  if (workspace ->> 'matching')::integer is distinct from 2
    or (workspace ->> 'total')::integer is distinct from 3
    or (workspace ->> 'next')::integer is distinct from 1
    or workspace #>> '{items,0,device_id}' is distinct from 'STICKER-M-1' then
    raise exception 'first sticker search page is incorrect: %', workspace;
  end if;

  workspace := public.list_print_candidates('STICKER-IT', 'test-pc01', 1, 1);
  if workspace -> 'next' is distinct from 'null'::jsonb
    or workspace #>> '{items,0,device_id}' is distinct from 'STICKER-MS-1' then
    raise exception 'last sticker search page is incorrect: %', workspace;
  end if;
end $$;

insert into public.user_bundle (id, user_id, bundle_id)
values (
  '30000000-0000-0000-0000-000000000002',
  'STICKER-IT',
  '20000000-0000-0000-0000-000000000001'
);

do $$
begin
  if private.sticker_label('STICKER-M-1', 1) ->> 'user_label' <> 'Nino and Carlo' then
    raise exception 'two-member first-name label is incorrect';
  end if;
end $$;

insert into public.user_bundle (id, user_id, bundle_id)
values (
  '30000000-0000-0000-0000-000000000003',
  'STICKER-EXEC',
  '20000000-0000-0000-0000-000000000001'
);

do $$
begin
  if private.sticker_label('STICKER-M-1', 1) ->> 'user_label'
    <> 'Ashley, Nino, and Carlo' then
    raise exception 'three-member first-name label is incorrect';
  end if;
end $$;

select public.update_print_candidate_copies('STICKER-IT', 'STICKER-M-1', 2);

do $$
declare
  items jsonb;
  second_items jsonb;
  batch_id uuid := gen_random_uuid();
  event_metadata jsonb;
begin
  items := public.list_print_candidates('STICKER-IT') -> 'items';
  second_items := public.list_print_candidates('STICKER-EXEC') -> 'items';
  if jsonb_array_length(items) <> 3 or items is distinct from second_items then
    raise exception 'managers did not receive the same print candidates';
  end if;
  if exists (select 1 from public.system_log where type = 'STICKER_BATCH_PRINTED') then
    raise exception 'preparing a print batch created an audit event';
  end if;

  perform public.update_print_candidate_copies('STICKER-EXEC', 'STICKER-M-1', 3);
  perform public.confirm_sticker_print('STICKER-IT', batch_id, items);
  perform public.confirm_sticker_print('STICKER-IT', batch_id, items);
  if (select array_agg(device_id) from public.sticker_print_candidate)
    is distinct from array['STICKER-M-1'] then
    raise exception 'confirmation must preserve modified candidate rows';
  end if;

  select metadata into strict event_metadata
  from public.system_log
  where type = 'STICKER_BATCH_PRINTED'
    and metadata ->> 'batch_id' = batch_id::text;

  if event_metadata ->> 'actor_id' <> 'STICKER-IT'
    or event_metadata ->> 'actor_name' <> 'Nino Administrator'
    or (event_metadata ->> 'sticker_count')::integer <> 4
    or (event_metadata ->> 'surface_count')::integer <> 3
    or (event_metadata ->> 'wire_count')::integer <> 1
    or jsonb_array_length(event_metadata -> 'items') <> 3 then
    raise exception 'printed audit metadata is incorrect: %', event_metadata;
  end if;
end $$;

do $$
declare
  removed integer;
begin
  begin
    perform public.clear_print_candidates('STICKER-TL');
    raise exception 'TL unexpectedly cleared the print candidates list';
  exception when sqlstate '42501' then null;
  end;

  removed := public.clear_print_candidates('STICKER-IT');
  if removed <> 1 or exists (select 1 from public.sticker_print_candidate) then
    raise exception 'clearing candidates did not remove the remaining stickers';
  end if;
  if (select count(*) from public.system_log where type = 'STICKER_BATCH_PRINTED') <> 1 then
    raise exception 'clearing candidates created a print audit event';
  end if;
  if (select count(*) from public.device where id like 'STICKER-%') <> 3 then
    raise exception 'clearing candidates removed inventory devices';
  end if;
end $$;

insert into public.device (id, type, brand, model, serial_no, condition, status)
select 'STICKER-BULK-' || i, 'MOUSE', 'Test', 'Mouse', 'SB' || i, 'GOOD', 'INVENTORY'
from generate_series(1, 251) as i;

do $$
declare
  workspace jsonb;
begin
  perform public.add_print_candidates(
    'STICKER-IT',
    array(select 'STICKER-BULK-' || i from generate_series(1, 250) as i)
  );
  perform public.add_print_candidates('STICKER-IT', array['STICKER-BULK-251']);
  workspace := public.list_print_candidates('STICKER-IT');
  if jsonb_array_length(workspace -> 'items') is distinct from (workspace ->> 'total')::integer
    or workspace -> 'next' is distinct from 'null'::jsonb then
    raise exception 'initial candidate list was truncated';
  end if;

  workspace := public.list_print_candidates('STICKER-IT', 'sticker-bulk');
  if jsonb_array_length(workspace -> 'items') is distinct from 251
    or workspace -> 'next' is distinct from 'null'::jsonb then
    raise exception 'candidate search results were truncated';
  end if;

  perform public.confirm_sticker_print('STICKER-IT', gen_random_uuid(), workspace -> 'items');
  if exists (select 1 from public.sticker_print_candidate where device_id like 'STICKER-BULK-%') then
    raise exception 'confirmation did not remove every candidate in the large batch';
  end if;
end $$;

rollback;
