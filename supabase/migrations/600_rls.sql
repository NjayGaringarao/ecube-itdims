-- Establish the fail-closed baseline after core tables exist. Keep RLS and
-- grants in 6xx access migrations, and keep this list aligned with public tables.
do $$ declare table_name text;

begin foreach table_name in array array ['user','file','room','deployment','bundle','user_bundle','device','sticker_print_candidate','device_borrow','system_log'] loop execute format(
  'alter table public.%I enable row level security',
  table_name
);

execute format(
  'revoke all on public.%I from public, anon, authenticated',
  table_name
);

execute format(
  'grant all on public.%I to service_role',
  table_name
);

end loop;

end $$;

-- This initial client policy exposes only an active user's own profile.
-- Manager reads and other table-specific policies are defined in later access migrations.
grant select on public."user" to authenticated;

create policy user_read_self on public."user" for select to authenticated
  using (id = (select private.actor_id()));
