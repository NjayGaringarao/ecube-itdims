-- Enforce shared print candidate relationships and copy bounds.
alter table public.sticker_print_candidate
  add constraint sticker_print_candidate_device_fk
    foreign key (device_id) references public.device(id) on delete cascade,
  add constraint sticker_print_candidate_added_by_fk
    foreign key (added_by) references public."user"(id) on delete restrict,
  add constraint sticker_print_candidate_copies_check
    check (copies between 1 and 10);
