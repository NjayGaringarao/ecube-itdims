-- Enforce bundle relationships and data integrity.
alter table
  public.bundle
add
  constraint bundle_deployment_fk foreign key (deployment_id) references public.deployment(id) on delete restrict,
add
  constraint bundle_name_check check (
    name = btrim(name)
    and name <> ''
  );
