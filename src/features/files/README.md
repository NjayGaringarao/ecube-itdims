# Files

## Feature Description

Private file storage and lifecycle capabilities consumed by attachment-owning features.

## Capabilities

- Reserve immutable uploads, transfer bytes, verify content, and authorize expiring reads.
- Finalize metadata within a consumer's transaction and retry reference-aware cleanup.
- Keep file contracts general; attachment purposes supply their eligibility rules.

## Decomposition Rules

Files owns storage transport, metadata access, validators, and lifecycle operations. Server-only preparation accepts a trusted policy bound by the consuming feature's authenticated action; browser input cannot choose policy, bucket, or object path. Services independently verify the active actor and ownership. Consumers own drafts, attachment intent, and relationship writes. No provider is needed for these stateless capabilities.

## Data Flow

Consumer purpose adapter -> authorized reservation -> client upload -> server verification -> consumer transaction calls Files helpers -> saved relationship -> authorized read.

Database helpers coordinate finalization, reference locks, and cleanup scheduling. Cleanup RPCs claim work before Storage deletion and remove metadata afterward; failed work remains retryable. The reference registry must include every supported attachment relationship. See [BP07](../../../docs/BP07-me-and-file-storage-integration-plan.md) and [maintenance](../../../scripts/maintenance/README.md).
