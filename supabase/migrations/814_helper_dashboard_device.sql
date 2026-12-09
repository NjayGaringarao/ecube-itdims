-- Project only device fields used by the personal dashboard.
create function private.dashboard_device(p_device public.device) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_device.id, 'type', p_device.type, 'brand', p_device.brand,
    'model', p_device.model, 'serial_no', p_device.serial_no,
    'remarks', p_device.remarks,
    'condition', p_device.condition, 'status', p_device.status
  );
$$;

revoke all on function private.dashboard_device(public.device) from public, anon, authenticated, service_role;
