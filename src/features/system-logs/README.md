# System Logs

## Feature Description

Provides active IT/Executive users with a persisted, read-only history of system events and their supporting metadata.

## Capabilities

- Browse bounded pages in either chronological order.
- Search stored identifiers, titles, types, and metadata; filter by supported event type.
- Interpret aggregate `SYSTEM_RESTORED` events with restored entity and relationship counts.
- Read event details independently of the loaded page and inspect technical metadata when needed.
- Interpret event metadata as readable English while retaining technical JSON in a collapsed diagnostic view.
- Export all records matching the active search/type/sort and optional Manila date range as a manager-authorized CSV.

## Decomposition Rules

- The workspace mounts a chronological feed and feature-owned detail modal without using the shared management split-panel layout.
- The feed renders interpreted summaries as semantic, clickable list items and owns only feed presentation.
- The detail modal owns its dialog behavior and presents the independently loaded, read-only event.
- The provider owns workspace state and notifications; feature-local hooks coordinate list and detail requests independently.
- Components access workspace state through the feature hook.
- Separate read actions verify the session/management role and use authenticated database access with RLS. No service credentials or client-supplied actor IDs are needed.
- Keep metadata flexible; event-specific details belong in metadata rather than new log fields.

## Data Flow

Verified manager -> authorized query -> persisted page -> provider/feed -> selected ID -> independent authorized detail read -> detail dialog.

Audit triggers and trusted RPCs capture historical actor, user, room, bundle, and bundle-member labels alongside their durable IDs. The feature-local interpreter turns those immutable snapshots into the detail view and CSV rows without resolving mutable current records. Export uses its own authorized bounded read and never depends on the provider's loaded pages.

Selection and filters survive responsive presentation changes and focus refreshes. New query identities invalidate older requests. Failed reads use the shared Toast; failed pagination retains its cursor. Recording events belongs at the mutation boundary, not in the log viewer.

## Constraints

- The viewer does not create, edit, or delete audit records.
- Restore summaries are written by the atomic, service-only restore RPC; per-entity restore triggers stay suppressed only inside its protected batch context.
- Do not record passwords, authentication tokens, or other secrets in metadata.
- Preserve event timestamps and display dates consistently in Asia/Manila.
- Page, action, RPC, and RLS boundaries enforce management access. Stored history remains append-only.
- Display historical values as recorded, including null/system actors and identifiers for deleted records. Do not resolve current entity state as a historical snapshot.
- Export rejects more than 10,000 matching rows instead of silently truncating and excludes raw metadata from the normal CSV.

See [BP08](../../../docs/BP08-system-logs-integration-plan.md) for integration and verification details.
