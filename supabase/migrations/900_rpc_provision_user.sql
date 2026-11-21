-- Provision one public user for an existing Auth account during initial setup or application restore.
create function public.provision_user(p_auth uuid, p_values jsonb, p_source text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  previous_context jsonb;
  existing public."user";
begin
  if jsonb_typeof(p_values) is distinct from 'object'
    or p_values - array['id','name','username','role','status'] <> '{}'::jsonb
    or exists (
      select 1 from unnest(array['id','name','username','role','status']) field
      where jsonb_typeof(p_values->field) is distinct from 'string'
    )
    or nullif(btrim(p_values->>'id'), '') is null
    or p_values->>'id' <> btrim(p_values->>'id')
    or length(p_values->>'id') > 120
    or nullif(btrim(p_values->>'name'), '') is null
    or p_values->>'name' <> btrim(p_values->>'name')
    or length(p_values->>'name') > 120
    or p_values->>'username' !~ '^[a-z0-9]+([._][a-z0-9]+)*$'
    or length(p_values->>'username') > 64
    or p_values->>'role' not in ('EXECUTIVE','TL','IT','AGENT')
    or p_values->>'status' not in ('ACTIVE','INACTIVE')
    or p_source not in ('initial-provisioning','application-restore') then
    raise exception 'Invalid user provisioning input' using errcode = '22023';
  end if;

  if not exists (
    select 1 from auth.users
    where id = p_auth
      and lower(email) = lower(p_values->>'username') || '@gmail.com'
  ) then
    raise exception 'Auth identity does not match the configured username' using errcode = '22023';
  end if;

  select * into existing from public."user" where id = p_values->>'id' for update;
  if found then
    if (existing.auth_id, existing.name, existing.role::text, existing.status::text)
      is distinct from (
        p_auth,
        p_values->>'name',
        p_values->>'role',
        p_values->>'status'
      ) then
      raise exception 'Existing user differs; no changes made' using errcode = '23505';
    end if;
    return;
  end if;

  if exists (select 1 from public."user" where auth_id = p_auth) then
    raise exception 'Auth identity already belongs to another profile' using errcode = '23505';
  end if;

  previous_context := private.set_audit_context(null, null, p_source);
  insert into public."user"(id, auth_id, name, role, status)
  values (
    p_values->>'id',
    p_auth,
    p_values->>'name',
    (p_values->>'role')::public.role_enum,
    (p_values->>'status')::public.user_status_enum
  );
  perform private.restore_audit_context(previous_context);
end $$;

revoke all on function public.provision_user(uuid, jsonb, text)
from public, anon, authenticated;
grant execute on function public.provision_user(uuid, jsonb, text) to service_role;
