-- Preserve referenced records and validate borrow history.
alter table public.device_borrow
  add constraint device_borrow_device_fk foreign key (device_id)
    references public.device(id) on delete restrict,
  add constraint device_borrow_borrow_fk foreign key (borrow_id)
    references public.borrow(id) on delete restrict,
  add constraint device_borrow_request_device_key unique (request_id, device_id),
  add constraint device_borrow_return_time check (resolved_at >= created_at);
