-- Enforce deployment relationships and data integrity.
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
