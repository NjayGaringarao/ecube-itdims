-- Enforce device relationships and data integrity.
alter table
  public.device
add
  constraint device_bundle_fk foreign key (bundle_id) references public.bundle(id) on delete
set
  null,
add
  constraint device_text_check check (
    id = btrim(id)
    and id <> ''
    and brand = btrim(brand)
    and model = btrim(model)
    and serial_no = btrim(serial_no)
    and (
      remarks is null
      or (
        remarks = btrim(remarks, E' \t\n\r')
        and remarks <> ''
        and length(remarks) <= 1000
      )
    )
  );
