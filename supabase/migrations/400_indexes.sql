create unique index room_name_unique on public.room (lower(name));

create unique index bundle_name_unique on public.bundle (lower(name));

-- PostgreSQL permits multiple NULLs; known serials remain case-insensitively unique.
create unique index device_serial_unique on public.device (lower(serial_no));

create index user_picture_idx on public."user" (picture_file_id);

create index file_uploader_idx on public.file (uploaded_by);

create index user_bundle_bundle_idx on public.user_bundle (bundle_id);

create index device_bundle_idx on public.device (bundle_id);

create index device_type_status_idx on public.device (type, status);

create index system_log_date_idx on public.system_log (created_at desc, id desc);

create index system_log_type_date_idx on public.system_log (type, created_at desc, id desc);

-- Index active projections and history references.
create unique index device_borrow_active_device_idx on public.device_borrow (device_id) where resolved_at is null;
create index device_borrow_active_source_idx on public.device_borrow (source_bundle_id) where resolved_at is null;
create index device_borrow_active_receiving_idx on public.device_borrow (receiving_bundle_id) where resolved_at is null;
create index device_borrow_device_idx on public.device_borrow (device_id);
create index device_borrow_source_idx on public.device_borrow (source_bundle_id);
create index device_borrow_receiving_idx on public.device_borrow (receiving_bundle_id);
