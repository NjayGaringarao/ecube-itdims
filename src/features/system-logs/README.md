# System Logs

## Feature Description

Provides a read-only history of recorded system events and their supporting metadata.

## Capabilities

- Browse events in reverse chronological order.
- Search event identifiers, types, and metadata; filter by event type.
- Inspect event details and structured metadata.

## Decomposition Rules

- Management composes the list and detail view using the shared responsive layout.
- The provider owns records, filters, selection, and workspace actions.
- Components access workspace state through the feature hook.
- Keep metadata flexible; event-specific details belong in metadata rather than new log fields.

## Data Flow

Recorded event -> provider records -> filtered list -> selected event -> read-only details.

Selection and filters survive responsive presentation changes. Recording events belongs at the mutation boundary, not in the log viewer.

## Constraints

- The viewer does not create, edit, or delete audit records.
- Do not record passwords, authentication tokens, or other secrets in metadata.
- Preserve event timestamps and display dates consistently in Asia/Manila.
- Backend integration must enforce access control and protect record integrity.
