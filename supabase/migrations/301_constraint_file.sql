-- Enforce file relationships and data integrity.
alter table
  public.file
add
  constraint file_uploader_fk foreign key (uploaded_by) references public."user"(id) on delete
set
  null,
add
  constraint file_object_unique unique (bucket, path),
add
  constraint file_size_check check (size_bytes >= 0),
add
  constraint file_text_check check (
    bucket = btrim(bucket)
    and bucket <> ''
    and path = btrim(path)
    and path <> ''
    and original_name = btrim(original_name)
    and original_name <> ''
    and mime_type = btrim(mime_type)
    and mime_type <> ''
  );
