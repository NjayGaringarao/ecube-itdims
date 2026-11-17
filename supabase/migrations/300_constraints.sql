alter table
  public."user"
add
  constraint user_auth_fk foreign key (auth_id) references auth.users(id) on delete restrict,
add
  constraint user_picture_fk foreign key (picture_file_id) references public.file(id) on delete
set
  null,
add
  constraint user_text_check check (
    id = btrim(id)
    and id <> ''
    and name = btrim(name)
    and name <> ''
  );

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

alter table
  public.room
add
  constraint room_name_check check (
    name = btrim(name)
    and name <> ''
  );

alter table
  public.deployment
add
  constraint deployment_room_fk foreign key (room_id) references public.room(id) on delete restrict,
add
  constraint deployment_name_check check (
    name = btrim(name)
    and name <> ''
  ),
add
  constraint deployment_cell_unique unique (room_id, coordinate_x, coordinate_y) deferrable initially immediate;

alter table
  public.bundle
add
  constraint bundle_deployment_fk foreign key (deployment_id) references public.deployment(id) on delete restrict,
add
  constraint bundle_name_check check (
    name = btrim(name)
    and name <> ''
  );

alter table
  public.user_bundle
add
  constraint user_bundle_user_fk foreign key (user_id) references public."user"(id) on delete restrict,
add
  constraint user_bundle_bundle_fk foreign key (bundle_id) references public.bundle(id) on delete cascade,
add
  constraint user_bundle_pair_unique unique (user_id, bundle_id);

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
  );

alter table
  public.system_log
add
  constraint system_log_title_check check (
    title = btrim(title)
    and title <> ''
  ),
add
  constraint system_log_metadata_check check (jsonb_typeof(metadata) = 'object');