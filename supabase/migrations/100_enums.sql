create type public.role_enum as enum ('EXECUTIVE', 'TL', 'IT', 'AGENT');

create type public.user_status_enum as enum ('ACTIVE', 'INACTIVE');

create type public.device_type_enum as enum (
    'MACHINE',
    'KEYBOARD',
    'MOUSE',
    'HEADSET',
    'WEBCAM',
    'ROUTER',
    'SWITCH',
    'FIREWALL',
    'LOAD_BALANCER',
    'CHAIR',
    'NETWORK_CABINET',
    'PSU'
);

create type public.device_condition_enum as enum ('NEW', 'GOOD', 'FAIR', 'POOR');

create type public.device_status_enum as enum ('INVENTORY', 'FOR_DISPOSAL', 'DISPOSED');

create type public.deployment_type_enum as enum ('WORKSTATION', 'NETWORK');

create type public.system_log_type_enum as enum (
    'USER_CREATED',
    'USER_UPDATED',
    'USER_DISABLED',
    'DEVICE_CREATED',
    'DEVICE_UPDATED',
    'DEVICE_DELETED',
  'BORROW_CREATED',
  'BORROW_RESOLVED',
    'DEVICE_STATUS_CHANGED',
    'BUNDLE_CREATED',
    'BUNDLE_UPDATED',
    'BUNDLE_DELETED',
    'DEPLOYMENT_CREATED',
    'DEPLOYMENT_UPDATED',
    'DEPLOYMENT_DELETED',
    'STICKER_BATCH_PRINTED',
    'SYSTEM_LOGS_EXPORTED',
    'DEVICES_EXPORTED',
    'BUNDLES_EXPORTED',
    'APPLICATION_BACKED_UP'
);
