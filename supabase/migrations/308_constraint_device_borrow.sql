-- Preserve participants while a device borrow is active.
alter table public.device_borrow
  add constraint device_borrow_device_fk foreign key (device_id)
    references public.device(id) on delete restrict,
  add constraint device_borrow_source_bundle_fk foreign key (source_bundle_id)
    references public.bundle(id) on delete restrict,
  add constraint device_borrow_receiving_bundle_fk foreign key (receiving_bundle_id)
    references public.bundle(id) on delete restrict,
  add constraint device_borrow_request_device_key unique (request_id, device_id),
  add constraint device_borrow_distinct_bundles
    check (source_bundle_id is null or source_bundle_id <> receiving_bundle_id),
  add constraint device_borrow_active_device_key unique (device_id);
