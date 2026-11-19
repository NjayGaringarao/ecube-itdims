-- Enforce system_log relationships and data integrity.
alter table
  public.system_log
add
  constraint system_log_title_check check (
    title = btrim(title)
    and title <> ''
  ),
add
  constraint system_log_metadata_check check (jsonb_typeof(metadata) = 'object');
