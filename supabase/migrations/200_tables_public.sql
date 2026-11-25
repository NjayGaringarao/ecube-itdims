-- Define public application tables and their initial access restrictions.
create table public."user" (
  id text primary key,
  auth_id uuid not null unique,
  role public.role_enum not null,
  picture_file_id uuid,
  name text not null,
  status public.user_status_enum not null default 'ACTIVE'
);

create table public.file (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  path text not null,
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  uploaded_by text,
  created_at timestamptz not null default now()
);

create table public.room (
  id uuid primary key default gen_random_uuid(),
  name text not null
);

create table public.deployment (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  name text not null,
  coordinate_x integer not null,
  coordinate_y integer not null,
  type public.deployment_type_enum not null
);

create table public.bundle (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  deployment_id uuid unique,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.user_bundle (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  bundle_id uuid not null,
  created_at timestamptz not null default now()
);

create table public.device (
  id text primary key,
  bundle_id uuid,
  type public.device_type_enum not null,
  brand text,
  model text,
  serial_no text,
  condition public.device_condition_enum not null,
  status public.device_status_enum not null default 'INVENTORY'
);

create table public.sticker_print_candidate (
  device_id text primary key,
  copies smallint not null default 1,
  added_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.borrow (
  id uuid primary key default gen_random_uuid(),
  source_bundle_id uuid,
  receiving_bundle_id uuid not null
);

create table public.device_borrow (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  borrow_id uuid not null,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.system_log (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type public.system_log_type_enum not null,
  metadata jsonb not null default '{}' :: jsonb,
  created_at timestamptz not null default now()
);

-- Fail closed from the moment tables exist; approved policies follow separately.
do $$ declare table_name text;

begin foreach table_name in array array ['user','file','room','deployment','bundle','user_bundle','device','sticker_print_candidate','borrow','device_borrow','system_log'] loop execute format(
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
