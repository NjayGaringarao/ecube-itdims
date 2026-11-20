# Me

## Feature Description

Self-service profile, picture, and password editing for the signed-in active user.

## Capabilities

- Persist name, username, picture replacement/removal, and password changes.
- Keep user ID and role read-only; keep profile and password drafts/reset behavior independent.
- Display stored private pictures and local previews through the shared `Picture` component.
- Report partial outcomes and finish credential auditing without repeating the Auth change.

## Decomposition Rules

The workspace composes the forms and notifications. The provider owns snapshots, drafts, image intent, operation state, and replacement-upload progress. Components consume the feature hook. Actions authorize profile operations and coordinate credential recovery. Me binds the shared picture policy on the server and consumes [Files](../files/README.md) for preparation, same-origin transport, verification, reads, and cleanup. The shared `Picture` component displays the preview and Me owns upload state.

## Data Flow

Verified identity -> profile and Files read -> independent drafts -> authorized action -> profile transaction/Auth operation -> authoritative result -> refreshed UI.

Username comes from Auth email, not the public profile. Passwords are never persisted in application records or logs. The profile transaction delegates metadata finalization and cleanup scheduling to Files helpers while owning the picture reference. Those changes commit together. Profile auditing is trigger-based; confirmed Auth changes are logged explicitly.

## Constraints

Keep editable snapshots stable during background refreshes and responsive resizing. Stale edits require review. Image restrictions belong to the profile flow, while FILE remains general. Storage cleanup is reference-aware and retryable; a failed cleanup does not undo a successful save. Auth and Storage cannot be rolled back as part of a database transaction, so partial and uncertain outcomes remain explicit.

See [BP07](../../../docs/backend-implementation-plans/BP07-me-and-file-storage-integration-plan.md) for integration details, [BP11](../../../docs/backend-implementation-plans/BP11-profile-picture-transport-plan.md) for the app-origin transport, and [file maintenance](../../../scripts/maintenance/README.md) for cleanup execution.
