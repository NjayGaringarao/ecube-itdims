-- Enforce room relationships and data integrity.
alter table
  public.room
add
  constraint room_name_check check (
    name = btrim(name)
    and name <> ''
  );
