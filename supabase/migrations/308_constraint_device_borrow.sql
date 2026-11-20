-- Preserve referenced records and validate borrow history.
alter table public.device_borrow
  add constraint device_borrow_device_fk foreign key (device_id)
    references public.device(id) on delete restrict,
  add constraint device_borrow_source_fk foreign key (source_bundle_id)
    references public.bundle(id) on delete restrict,
  add constraint device_borrow_receiving_fk foreign key (receiving_bundle_id)
    references public.bundle(id) on delete restrict,
  add constraint device_borrow_distinct_bundles check (source_bundle_id <> receiving_bundle_id),
  add constraint device_borrow_reason check (reason = btrim(reason) and reason ~ '[^[:space:]]' and length(reason) <= 1000),
  add constraint device_borrow_return_time check (resolved_at >= created_at);
