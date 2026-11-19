-- Enforce user relationships and data integrity.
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
