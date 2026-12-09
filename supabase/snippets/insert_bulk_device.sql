--This snippets allows inserting multiple devices with the same condition and status
with
  input_ids (id) as (
    values
      ('HS-0300'),
      ('HS-0326')
  ),
  unique_ids as (
    select distinct
      id
    from
      input_ids
  ),
  inserted as (
    insert into
      public.device (
        id,
        type,
        brand,
        model,
        serial_no,
        "condition",
        status
      )
    select
      id,
      case left(id, 2)
        when 'MA' then 'MACHINE'
        when 'KB' then 'KEYBOARD'
        when 'MS' then 'MOUSE'
        when 'HS' then 'HEADSET'
        when 'WC' then 'WEBCAM'
        when 'R-' then 'ROUTER'
        when 'SW' then 'SWITCH'
        when 'FW' then 'FIREWALL'
        when 'LB' then 'LOAD_BALANCER'
        when 'CH' then 'CHAIR'
        when 'NC' then 'NETWORK_CABINET'
        when 'PS' then 'PSU'
      end::public.device_type_enum null,
      null,
      null,
      'GOOD'::public.device_condition_enum, -- replace with the necessary condition
      'INVENTORY'::public.device_status_enum -- replace with the necessary status
    from
      unique_ids
    on conflict (id) do nothing
    returning
      id
  )
select
  id
from
  inserted
order by
  id;