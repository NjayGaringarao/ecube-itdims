# System Logs

## Feature Description

Provides active IT/Executive users with a persisted, read-only history of system events and their supporting metadata.

## Capabilities

- Browse bounded pages in either chronological order.
- Search stored identifiers, titles, types, and metadata; filter by supported event type.
- Read event details independently of the loaded page and inspect metadata as one JSON block.

## Decomposition Rules

- Management composes the list and detail view using the shared responsive layout.
- The provider owns workspace state and notifications; feature-local hooks coordinate list and detail requests independently.
- Components access workspace state through the feature hook.
- Separate read actions verify the session/management role and use authenticated database access with RLS. No service credentials or client-supplied actor IDs are needed.
- Keep metadata flexible; event-specific details belong in metadata rather than new log fields.

## Data Flow

Verified manager -> authorized query -> persisted page -> provider/list -> selected ID -> independent authorized detail read.

Selection and filters survive responsive presentation changes and focus refreshes. New query identities invalidate older requests. Failed reads use the shared Toast; failed pagination retains its cursor. Recording events belongs at the mutation boundary, not in the log viewer.

## Constraints

- The viewer does not create, edit, or delete audit records.
- Do not record passwords, authentication tokens, or other secrets in metadata.
- Preserve event timestamps and display dates consistently in Asia/Manila.
- Page, action, RPC, and RLS boundaries enforce management access. Stored history remains append-only.
- Display historical values as recorded, including null/system actors and identifiers for deleted records. Do not resolve current entity state as a historical snapshot.

See [BP08](../../../docs/BP08-system-logs-integration-plan.md) for integration and verification details.
