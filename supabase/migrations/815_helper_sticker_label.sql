-- Build the trusted, printable sticker identity from current official allocation data.
create function private.sticker_label(p_device text, p_copies integer)
returns jsonb language plpgsql stable security definer
set search_path = '' as $$
declare
  target public.device;
  bundle_name text;
  full_names text[];
  first_names text[];
  user_label text;
  template text;
begin
  select d.* into target
  from public.device d
  where d.id = p_device;

  if not found then
    raise exception 'Device not found' using errcode = 'P0002';
  end if;

  if p_copies is null or p_copies not between 1 and 10 then
    raise exception 'Invalid sticker copies' using errcode = '22023';
  end if;

  select b.name into bundle_name
  from public.bundle b
  where b.id = target.bundle_id;

  select
    array_agg(regexp_replace(btrim(u.name), '\s+', ' ', 'g') order by u.id),
    array_agg(split_part(regexp_replace(btrim(u.name), '\s+', ' ', 'g'), ' ', 1) order by u.id)
  into full_names, first_names
  from public.user_bundle membership
  join public."user" u on u.id = membership.user_id
  where membership.bundle_id = target.bundle_id;

  if coalesce(cardinality(first_names), 0) = 1 then
    user_label := full_names[1];
  elsif cardinality(first_names) = 2 then
    user_label := first_names[1] || ' and ' || first_names[2];
  elsif cardinality(first_names) > 2 then
    user_label := array_to_string(first_names[1:cardinality(first_names) - 1], ', ')
      || ', and ' || first_names[cardinality(first_names)];
  end if;

  template := case
    when target.type in ('MOUSE', 'HEADSET', 'WEBCAM') then 'WIRE'
    else 'SURFACE'
  end;

  return jsonb_build_object(
    'device_id', target.id,
    'device_type', target.type,
    'device_status', target.status,
    'brand', target.brand,
    'model', target.model,
    'bundle_name', coalesce(bundle_name, 'UNASSIGNED'),
    'user_names', to_jsonb(coalesce(full_names, array[]::text[])),
    'user_label', user_label,
    'template', template,
    'copies', p_copies
  );
end $$;

revoke all on function private.sticker_label(text, integer)
from public, anon, authenticated;

grant execute on function private.sticker_label(text, integer) to service_role;
