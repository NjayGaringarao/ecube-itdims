# Single-event Application Restore Plan

## Decision

Replace the restore script's per-entity database RPC calls with one dedicated,
service-role-only `restore_application` RPC. The RPC restores all public users,
devices, bundles, memberships, device assignments, and deployments in one
PostgreSQL transaction, then writes one `SYSTEM_RESTORED` system log in that
same transaction.

Auth accounts remain an external prerequisite. Supabase Auth Admin API calls
cannot participate in a PostgreSQL transaction, so the script must prepare and
reconcile the required Auth accounts before calling `restore_application`.
Never pass restoration passwords to the RPC or reset the password of an
already-matched Auth account.

This plan supersedes the per-record database RPC and per-entity restore audit
decision in the [original backup and restore plan](./backup-and-restore-implementation-plan.md).
The implementation uses migrations 969–972, the maintenance restore command,
and System Logs interpretation/export.

## Goals

- Commit all reconstructable public application records atomically.
- Emit one system-restore event for a successful restore that inserts records,
  rather than per-user, device, bundle, or deployment events.
- Preserve existing validation, authorization, integrity triggers, matching
  record behavior, no-overwrite guarantees, and safe retry behavior.
- Keep authentication account creation outside the database transaction and
  make its interrupted-operation recovery explicit.
- Keep the existing backup ZIP format unchanged.

## Restore boundary and flow

1. Validate the complete backup offline and calculate a stable package
   fingerprint from its validated content.
2. Verify the loopback target, seeded rooms, existing records, and audit-log
   sources using the current preflight rules.
3. Prepare the required Auth accounts using the existing role-default
   passwords only for newly created accounts. Do not change passwords for
   already-linked matching accounts.
4. Build a database payload containing the public user fields and their
   corresponding Auth UUIDs, plus the device, bundle, and deployment arrays.
   Exclude passwords and unrelated Auth metadata.
5. Call `restore_application` once. It validates the full payload, acquires
   the required transaction locks, rejects conflicts, inserts only missing
   records in dependency order, and writes the summary event only if at least
   one public record was inserted.
6. Verify the resulting reconstructable state against the package.

All database changes and the summary event commit or roll back together. A
matching no-op rerun inserts no additional event. If the RPC result is
uncertain, the script re-reads the target and treats a fully matching
reconstructed state as a completed restore; it must not retry in a way that
creates a duplicate summary event.

Auth account creation can still be interrupted before the database RPC. Preserve
the current rule that arbitrary unlinked Auth accounts are not adopted based
only on a matching email. During implementation, define a server-managed
restore-operation marker or an equivalent safe reconciliation/compensation
mechanism for accounts created by an interrupted attempt. Retain the package
identity across retries, never overwrite a password, and stop on ambiguous
account ownership.

## RPC and audit design

`restore_application` is a narrow maintenance boundary, not a general-purpose
bulk-write API:

- Grant execution only to `service_role`; revoke it from `public`, `anon`, and
  `authenticated`.
- Validate every collection, field allowlist, enum, relationship, duplicate,
  and reference before making writes.
- Confirm each supplied Auth UUID has the expected Auth email for its backup
  username and is not linked to another profile.
- Require the seeded room set to match the backup manifest.
- Compare existing records with the package. Accept only exact matches, insert
  missing records, and reject mismatches or extra records; never update or
  delete application records.
- Preserve existing row locks, foreign keys, uniqueness checks, manager
  protection, assignment rules, room occupancy rules, and inventory write
  serialization. Audit suppression must not disable integrity or access
  enforcement.
- Establish a distinct protected transaction context for the aggregate restore,
  such as `application-restore-batch`, which only the new RPC can set. Do not
  suppress based on the existing `application-restore` source alone because the
  current per-entity RPCs use it. Do not use a client-settable GUC, request
  parameter, or general trigger-disable switch as the suppression mechanism.
- Make the row-audit trigger functions skip event creation only when that
  unique protected context identifies this dedicated restore. The summary
  event's external metadata source remains `application-restore`. The bundle audit
  capture/flush path must also avoid queuing or emitting per-bundle events for
  that context. Normal application, provisioning, service-role, and manual SQL
  audit behavior remains unchanged.
- Insert one `SYSTEM_RESTORED` event at the end of the transaction, with
  `source: application-restore`, a restore stage, package fingerprint, and
  aggregate counts by entity. Do not copy passwords, tokens, or full backup
  payloads into metadata. Use a null actor for this system-attributed event.

The summary event is an audit record, not a replacement for validation or
authorization. System-log append-only protections remain enabled.

## Auth retry and failure handling

The database transaction guarantees that a failed restore leaves neither a
partial public reconstruction nor a summary event. It cannot roll back Auth
accounts prepared before the RPC. The script must therefore:

- Distinguish accounts created by this restore operation from unrelated or
  ambiguous accounts before adopting them on retry.
- Remove only accounts provably created by the failed current attempt when the
  database transaction definitely did not commit.
- On an uncertain RPC response, inspect reconstructed state and the
  `SYSTEM_RESTORED` event before deciding whether the database operation
  completed.
- Never delete Auth accounts linked to a public profile or reset existing
  credentials.
- Report incomplete Auth cleanup explicitly without claiming the restore
  succeeded or silently ignoring the condition.

Keep system logs append-only. Do not delete historical per-entity events from
restore attempts made by the older implementation.

## Schema and application work

1. Add `SYSTEM_RESTORED` to the system-log enum and generated database types.
2. Add the event to supported System Logs filters and teach the interpreter and
   CSV export to display a concise summary using its aggregate metadata.
3. Add the dedicated `restore_application` RPC with strict validation,
   dependency-ordered inserts, matching-record handling, transaction locking,
   its unique protected batch-audit context, and the final summary event.
4. Update the user, device, bundle, and deployment audit trigger paths to
   suppress only restore-attributed per-entity events. Keep non-audit triggers
   and constraints active.
5. Update `restore.mjs` and `restore-client.mjs` to prepare Auth accounts,
   invoke the one database RPC, reconcile uncertain outcomes, and verify state.
   Keep `provision_user` for first-administrator provisioning only; remove
   restore-specific per-record RPCs if no remaining caller uses them.
6. Update migration definitions according to the repository's migration
   history: revise initial migrations only while the schema is still in initial
   development; after shared deployment, add forward migrations. Do not reset a
   shared or ambiguous database.
7. Update the maintenance and backup/restore documentation after behavior is
   implemented, and remove obsolete restore RPC references and type entries.

## Verification

Run focused contract tests and rollback-only database tests on a disposable
local Supabase stack. Cover:

- A restore with users, devices, memberships, bundles, and placements yields
  exactly one `SYSTEM_RESTORED` event and no per-entity restore events.
- The summary metadata has the expected source, package fingerprint, and
  counts, with no passwords or tokens.
- A restore that inserts no records is a no-op and adds no event.
- Any invalid or conflicting record rolls back all database writes and the
  summary event.
- User, device, bundle, deployment, membership, assignment, and room
  constraints remain effective during restore.
- Existing exact records are accepted, while differing or extra records are
  rejected without overwrite.
- An uncertain committed RPC response can be reconciled without duplicate
  events; an interrupted Auth preparation does not adopt ambiguous accounts or
  change existing passwords.
- Normal management writes and initial-administrator provisioning still emit
  their existing audit events.
- System Logs filters, interpretation, detail view, and export handle
  `SYSTEM_RESTORED`.
- The existing restore verification and backup-format checks continue to pass.

Run the end-to-end backup, disposable reset, restore, sign-in, state comparison,
and matching rerun only against a disposable local stack.

## Acceptance criteria

- The restore script makes one database RPC call for the complete public
  reconstruction rather than one call per entity.
- Public restoration is atomic; failure cannot leave a partial database restore
  or a summary event without its data.
- A successful restore that inserts records generates one system-restore log,
  not per-entity logs; a matching no-op rerun generates none.
- Audit suppression is confined to the protected restore context and cannot
  suppress integrity enforcement or normal audit events.
- Auth account recovery remains explicit and safe across interruption,
  uncertain RPC outcomes, and retry.
- Existing no-overwrite, append-only log, service-role, and loopback-only
  guarantees remain intact.
