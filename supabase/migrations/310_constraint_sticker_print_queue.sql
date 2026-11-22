-- Enforce shared sticker queue relationships and copy bounds.
alter table public.sticker_print_queue
  add constraint sticker_print_queue_device_fk
    foreign key (device_id) references public.device(id) on delete cascade,
  add constraint sticker_print_queue_added_by_fk
    foreign key (added_by) references public."user"(id) on delete restrict,
  add constraint sticker_print_queue_copies_check
    check (copies between 1 and 10);
