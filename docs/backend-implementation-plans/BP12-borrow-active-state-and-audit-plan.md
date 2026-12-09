# BP12: Borrow Active-State and Audit Model

Status: Implemented; deletion policy confirmed.

Replace the grouped `public.borrow` plus retained `public.device_borrow` history model with active-only device borrow rows. Use transactional system-log events as the durable record of creation and return, and aggregate active rows for borrow-list reads. The [database contract](BP00-database-contract.md), [borrowing plan](../uiux-enhancement-implementation-plans/device-borrowing-plan.md), and [local conversion runbook](BP12-local-borrow-conversion.md) describe the implemented schema and safe treatment of existing local data.

## Target contract

- Remove `public.borrow`. A source/receiving pair is a read-time grouping, not a stored entity.
- `public.device_borrow` contains active loans only. Each row owns its UUID, device ID, nullable source bundle ID (null means inventory), receiving bundle ID, request UUID, and creation timestamp. Remove `resolved_at`.
- Keep one active loan per device with a unique constraint/index. Keep device and bundle references for active rows so current loans prevent deletion of their participants. Once the active row is returned and deleted, past borrow history must not block hard deletion of the device or either bundle. Require source and receiving bundles to differ when source is non-null.
- A return deletes the active row. The deletion and its `BORROW_RESOLVED` system-log insert happen in the same transaction. The row's UUID is the return target; the log preserves that identifier after deletion.
- The system log is the historical record. Creation and return events retain event time, verified actor identity/name, operation/request ID, device identity and useful device attributes, source and receiving IDs and display snapshots, and the original loan creation time. Use the existing audit event vocabulary and preserve compatibility with System Logs presentation where practical. Do not store credentials or secrets in metadata.
- No new public borrow-history table or entity is introduced.

## Writes, audit, and retry behavior

1. Create remains one transaction: validate the active manager, request UUID, distinct device IDs, origin/receiver, current official allocation, and `INVENTORY` status; serialize against inventory writes; insert one active row per device; emit one `BORROW_CREATED` event per inserted row.
2. Return validates the active manager and active row, sets audit context, and deletes that row. The delete trigger emits `BORROW_RESOLVED` using `OLD` and event-time snapshots. A failed audit insert rolls back the deletion.
3. A request UUID remains the idempotency key after active rows are deleted. On retry, creation checks append-only `BORROW_CREATED` events by operation ID, verifies the original pair and exact device set, and returns the prior result without creating loans again. Reusing the UUID with a different payload is rejected. This requires create events to remain available in the live database for the lifetime of a retry; verify the existing append-only and system-log access/retention rules support that assumption.
4. Keep the existing inventory lock and guard. Any `device_borrow` row now means active, so inventory availability and allocation/status protection no longer filter on `resolved_at`.

## Reads and callers

- Rewrite `search_active_borrow` to aggregate directly from active rows by source and receiving bundle. Return one grouped result per pair, with each active row's UUID available for individual returns. Define a stable group key for the UI from the pair (including the null-source inventory case); do not imply that a pair has a persisted entity ID.
- Update the Borrow feature types and adapters to consume the aggregate and continue returning individual devices by active-row UUID.
- Update `list_my_bundles` so personal Borrow In/Borrowed Out projections join directly to active rows and retain current membership scoping and projected fields.
- Update borrow-origin/device eligibility, inventory counts, bundle workspace projections, and other `resolved_at IS NULL` checks to use row existence. Preserve current availability semantics for inventory and official assignment.
- Remove `borrow` table access grants and RLS policy; retain manager read access to active `device_borrow` rows under the current access model. Keep all mutations behind the existing manager-checked RPCs.
- Preserve the event metadata fields expected by System Logs filters, details, and export. Remove or replace `borrow_id`/`bundle_pair_id` references only after checking their consumers.

## Schema and migration work

Update the canonical initial schema and all dependent definitions: public table definitions, constraints, indexes, management access policies, borrow guard and audit triggers, create/resolve/search RPCs, `list_my_bundles`, inventory availability queries, bundle workspace projections, and generated database types. Keep trigger functions and bindings together by responsibility, and retain the repository's SQL migration numbering conventions. Update the database contract and both borrowing documents in the same change.

The repository is still in initial schema development, so the canonical replay path should fold these changes into the owning initial migrations rather than leave corrective amendments. The local database may already have the old migrations applied; preserve its data and do not reset it. Provide a separately documented, data-preserving local conversion/reconciliation procedure before applying the folded migration history to that database.

## Existing local data conversion

The conversion must be ordered and checked before dropping `public.borrow`:

1. Join existing device rows to their pair and copy source/receiving IDs onto each active row.
2. Confirm every already-resolved device row has a corresponding `BORROW_RESOLVED` audit event with the needed historical details. Do not silently discard a resolved row whose return event is absent; report it for explicit repair or a documented conversion rule.
3. Preserve existing active row IDs, request IDs, creation times, and creation events. Remove resolved rows only after the event check passes.
4. Install the delete-based audit behavior and revised guard, verify direct references and indexes, then remove the pair table and its policies/constraints.
5. Confirm counts by pair and device before/after, that no device has multiple active rows, and that event totals and payloads remain consistent.

The current schema already has create/resolve audit triggers, so the conversion should reuse their existing events rather than manufacture duplicate history. Do not emit new borrow events for rows merely being converted.

## Backup and restore contract

Include active borrowing in the application backup and restore. The payload must represent active rows only; there are no resolved rows in the target model. Include each active row's stable device-borrow ID, request ID, device ID, source bundle name (null for inventory), receiving bundle name, and original `created_at`. Resolve bundle names and device IDs against the records in the same archive during validation. Preserve IDs and timestamps so the active record remains correlated with its create audit event; map bundle names to the newly reconstructed bundle IDs during restore.

Also include the `BORROW_CREATED` system-log event for each backed-up active row, with its actor, event time, and snapshots. This preserves the creation history for loans that are still active after restore. Do not include unrelated historical borrow events or claim to restore the complete system-log history. Returned borrow history and all other historical system logs remain outside this application-state backup.

Restore active device-borrow rows only after users, devices, bundles, and memberships have been reconstructed and validated. Map source/receiving bundle names to restored bundle IDs; preserve null source for inventory. Restore the associated create event under the existing trusted restore boundary without generating a duplicate `BORROW_CREATED` event. The archive must validate that each active row has exactly one matching create event, references an included device and valid bundle names, has a unique device and borrow ID, and has no duplicate request/device pair. The restore transaction must enforce the same active-device uniqueness and inventory/source invariants as ordinary creation. Keep any restore-level audit entry clear that rows were reconstructed from backup rather than newly borrowed.

Change backup counts and manifest fields to distinguish `active_device_borrows` as included records from omitted history. Remove the resolved-row count. Update restore confirmation text and documentation so operators can see the number of active borrows that will be restored, while still stating that returned-borrow history and unrelated system logs are omitted. Update the restore RPC's empty-target checks and locks to support these active rows under the active-only schema.

## Acceptance criteria

- A fresh replay produces no `public.borrow` table and no `resolved_at` column; only active device borrow rows exist.
- Create is atomic, audited, manager-only, race-safe against inventory mutations, and retry-safe even after a return.
- Return deletes exactly one active row and records an attributed resolution event atomically. Repeated return does not create another event.
- Aggregated Borrow page, personal dashboard projections, availability/count queries, and bundle workspace agree on active state and support the inventory-origin null source.
- System Logs still renders and exports borrow create/return events with enough snapshots to explain them after current entities change or are deleted.
- Data-preserving local conversion validates prior return events and preserves active rows without duplicate logs; no database reset is part of this work.
- Backup/restore includes active borrow rows and their creation audit events, restores them against reconstructed devices/bundles, reports included counts, and clearly states that returned-borrow history and unrelated system logs are omitted.
- Database contract, borrowing docs, generated types, and callers describe the same model.

## Confirmed deletion policy

Hard deletion of a device or source/receiving bundle is allowed after no active borrow references it. Returned borrow rows are deleted; their system-log snapshots retain the historical explanation without foreign keys that block deletion. Active borrows continue to prevent deletion through their references.
