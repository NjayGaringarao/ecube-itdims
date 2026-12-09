-- Define protected internal storage for transaction-scoped audit attribution.
create schema if not exists private;

revoke all on schema private
from
  public,
  anon,
  authenticated;

-- Protected transaction-local attribution storage shared by audit triggers.
create table private.user_audit_context (
  transaction_id bigint not null,
  backend_id integer not null,
  actor_id text,
  actor_name text,
  operation_id uuid,
  source text not null,
  reason text check (
    reason is null
    or (
      reason = btrim(reason, E' \t\n\r')
      and reason <> ''
      and length(reason) <= 1000
    )
  ),
  primary key (transaction_id, backend_id)
);

revoke all on private.user_audit_context
from
  public,
  anon,
  authenticated,
  service_role;

-- Before-images retained only until deferred bundle audit processing completes.
create table private.bundle_audit_pending (
  transaction_id bigint not null,
  backend_id integer not null,
  bundle_id uuid not null,
  before_value jsonb,
  attribution jsonb not null,
  primary key(transaction_id, backend_id, bundle_id)
);

revoke all on private.bundle_audit_pending
from
  public,
  anon,
  authenticated,
  service_role;
-- Immutable upload reservations and durable cleanup, with an optional management requester.
create table private.file_lifecycle (
 id uuid primary key default gen_random_uuid(),
 owner_id text not null,
 requested_by text,
 bucket text not null,
 path text not null,
 original_name text not null,
 mime_type text not null,
 size_bytes bigint not null,
 file_id uuid,
 state text not null default 'upload' check(state in ('upload','linked','cleanup','deleting')),
 available_at timestamptz not null default now() + interval '3 hours',
 claim_token uuid,
 claimed_until timestamptz,
 created_at timestamptz not null default now(),
 unique(bucket,path)
);
revoke all on private.file_lifecycle from public,anon,authenticated,service_role;

-- Cross-request credential deduplication; never stores passwords or password hashes.
create table private.me_credentials (
 id uuid primary key,
 actor_id text not null,
 auth_id uuid not null,
 kind text not null check(kind in ('username','password')),
 desired_email text,
 state text not null default 'pending' check(state in ('pending','complete','failed','uncertain','expired')),
 expires_at timestamptz not null default now() + interval '5 minutes',
 created_at timestamptz not null default now()
);
revoke all on private.me_credentials from public,anon,authenticated,service_role;
