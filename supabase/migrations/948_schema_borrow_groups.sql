-- Group existing and future loans by their source and receiving bundle, retaining device history.
create table public.borrow (
  id uuid primary key default gen_random_uuid(),
  source_bundle_id uuid references public.bundle(id) on delete restrict,
  receiving_bundle_id uuid not null references public.bundle(id) on delete restrict,
  constraint borrow_distinct_bundles check (source_bundle_id <> receiving_bundle_id),
  constraint borrow_bundle_pair_key unique nulls not distinct (source_bundle_id, receiving_bundle_id)
);
alter table public.borrow enable row level security;
revoke all on public.borrow from public, anon, authenticated, service_role;
grant select on public.borrow to authenticated, service_role;
create policy borrow_manager_read on public.borrow for select to authenticated
  using ((select private.can_manage_users()));

alter table public.device_borrow add column borrow_id uuid, add column request_id uuid;

insert into public.borrow(source_bundle_id, receiving_bundle_id)
select distinct source_bundle_id, receiving_bundle_id from public.device_borrow;

alter table public.device_borrow disable trigger guard_device_borrow;
update public.device_borrow d set borrow_id = b.id, request_id = d.id
from public.borrow b
where b.source_bundle_id is not distinct from d.source_bundle_id
  and b.receiving_bundle_id = d.receiving_bundle_id;
alter table public.device_borrow enable trigger guard_device_borrow;

alter table public.device_borrow
  alter column borrow_id set not null,
  alter column request_id set not null,
  add constraint device_borrow_borrow_fk foreign key (borrow_id) references public.borrow(id) on delete restrict,
  add constraint device_borrow_request_device_key unique (request_id, device_id),
  drop column source_bundle_id,
  drop column receiving_bundle_id,
  drop column reason;

create index borrow_receiving_bundle_idx on public.borrow (receiving_bundle_id);
create index device_borrow_borrow_idx on public.device_borrow (borrow_id);
create index device_borrow_active_borrow_idx on public.device_borrow (borrow_id) where resolved_at is null;
