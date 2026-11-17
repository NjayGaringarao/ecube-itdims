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
  operation_id uuid,
  source text not null,
  primary key (transaction_id, backend_id)
);

revoke all on private.user_audit_context
from
  public,
  anon,
  authenticated,
  service_role;