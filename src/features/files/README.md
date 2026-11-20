# Files

## Feature Description

Private file storage and lifecycle capabilities consumed by attachment-owning features.

## Capabilities

- Reserve immutable uploads, stream bytes through authenticated app routes, verify content, and authorize private reads.
- Finalize metadata within a consumer's transaction and retry reference-aware cleanup.
- Keep file contracts general; attachment purposes supply their eligibility rules.

## Decomposition Rules

Files owns storage transport, metadata access, validators, and lifecycle operations. Server-only preparation accepts a trusted policy bound by the consuming feature's authenticated action; browser input cannot choose policy, bucket, object path, or Storage authorization. Services independently verify the active actor and ownership. Consumers own drafts, attachment intent, and relationship writes. No provider is needed for these stateless capabilities.

## Data Flow

Consumer purpose adapter -> authorized reservation -> same-origin streamed upload -> server verification -> consumer transaction calls Files helpers -> saved relationship -> same-origin streamed read.

Profile-picture transfers use authenticated Node route handlers. Self-service reservations belong to the signed-in user. Management reservations bind the target and the requesting administrator. The upload handler creates the signed Storage authorization server-side, binds its expiry, and counts the streamed request against the reservation. The read handler validates the live profile reference and reads through the authenticated Supabase client so Storage RLS applies. The list variant derives a thumbnail from the same stored source.

Database helpers coordinate finalization, reference locks, and cleanup scheduling. Cleanup RPCs claim work before Storage deletion and remove metadata afterward. Failed work remains retryable. The reference registry must include every supported attachment relationship. See [BP07](../../../docs/backend-implementation-plans/BP07-me-and-file-storage-integration-plan.md), [BP11](../../../docs/backend-implementation-plans/BP11-profile-picture-transport-plan.md), and [maintenance](../../../scripts/maintenance/README.md).
