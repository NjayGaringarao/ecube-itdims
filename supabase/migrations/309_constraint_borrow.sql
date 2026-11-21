-- Retain referenced bundles and enforce one borrow group per bundle pair.
alter table public.borrow add constraint borrow_source_bundle_id_fkey foreign key (source_bundle_id) references public.bundle (id) on delete restrict,
add constraint borrow_receiving_bundle_id_fkey foreign key (receiving_bundle_id) references public.bundle (id) on delete restrict,
add constraint borrow_distinct_bundles check (source_bundle_id <> receiving_bundle_id),
add constraint borrow_bundle_pair_key unique nulls not distinct (source_bundle_id, receiving_bundle_id);