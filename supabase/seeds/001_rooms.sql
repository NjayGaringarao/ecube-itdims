insert into public.room (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'Operations'),
  ('00000000-0000-4000-8000-000000000002', 'Network Room'),
  ('00000000-0000-4000-8000-000000000003', 'Training Room')
on conflict do nothing;
