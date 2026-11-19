-- Enforce user_bundle relationships and data integrity.
alter table
  public.user_bundle
add
  constraint user_bundle_user_fk foreign key (user_id) references public."user"(id) on delete restrict,
add
  constraint user_bundle_bundle_fk foreign key (bundle_id) references public.bundle(id) on delete cascade,
add
  constraint user_bundle_pair_unique unique (user_id, bundle_id);
