-- Reject changes to primary keys and the user Auth identity.
create function private.protect_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id then raise exception 'Primary keys are immutable'; end if;
  if tg_table_name = 'user' then
    if to_jsonb(new)->'auth_id' is distinct from to_jsonb(old)->'auth_id' then
      raise exception 'Auth identity is immutable';
    end if;
  end if;
  return new;
end $$;
do $$
declare table_name text;
begin
  foreach table_name in array array['user','file','room','deployment','bundle','user_bundle','device','system_log'] loop
    execute format('create trigger protect_identity before update on public.%I for each row execute function private.protect_identity()', table_name);
  end loop;
end $$;

revoke all on function private.protect_identity() from public, anon, authenticated;
