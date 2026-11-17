insert into public.room (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'Area 1'),
  ('00000000-0000-4000-8000-000000000004', 'Area 2'),
  ('00000000-0000-4000-8000-000000000005', 'Area 3'),
on conflict do nothing;
