# Trigger-Based Audit Logging Plan

Part 4 of the [backend implementation plan](backend-implementation-plan.md), before Devices integration. Decouple public-record audit generation from individual mutation actions while preserving authorization and atomicity.

## Initial scope

- Add USER `AFTER INSERT` and `AFTER UPDATE` audit triggers.
- Inserts emit `USER_CREATED`. Updates emit `USER_UPDATED` only when relevant profile fields actually change. An ACTIVE-to-INACTIVE transition additionally emits `USER_DISABLED`; reactivation emits `USER_UPDATED`.
- Relevant fields are name, role, status, and picture_file_id. Keep existing event enums and exclude no-op updates and internal bookkeeping.
- Keep credential logging explicit initially: Auth email/password updates happen outside the public-profile transaction. Do not add triggers to managed Auth tables in this phase.
- Use database triggers, not frontend listeners or Realtime subscriptions, as the source of audit events.

## Implementation

1. **Define actor attribution.** For authenticated database requests, resolve the active public actor through auth.uid(). For trusted service-role mutations, set verified actor and operation context transaction-locally inside the authorized RPC. Never trust client-submitted actor IDs or use session-wide context that can leak between pooled requests.
2. **Handle noninteractive writes.** Initial setup has no existing public administrator, and trusted maintenance scripts use service credentials. Define explicit system attribution for those paths without impersonating a user. For manual administrative SQL without actor context, record an explicit unattributed/system source rather than inventing a human actor. Preserve historical actor identifiers without requiring the actor to remain active after a self-disable operation.
3. **Create restricted trigger helpers.** Insert append-only events with safe identifiers, changed-field information, actor/source, and optional operation correlation. Exclude passwords, password hashes, tokens, and credentials. Restrict helper execution and use a safe search_path. An audit insertion failure must roll back the associated public-record mutation.
4. **Replace explicit profile logs.** Update create_profile and update_profile to establish context and rely on triggers. Remove their direct USER_CREATED, USER_UPDATED, and USER_DISABLED inserts so a change produces exactly one intended set of events. Preserve existing authorization, locks, stale-edit checks, and retry behavior.
5. **Preserve credential recovery.** Retain log_credentials and its retry deduplication. Combined profile/credential edits can legitimately produce separate profile and credential events; distinguish their stages and correlate them through the operation ID.
6. **Verify every write path.** Cover Users actions, initial provisioning, application restoration, approved self-profile updates, and direct SQL. Apply the pattern to Devices, Bundles, and Deployment as those features integrate; define their event mappings and relationship-change coverage before removing existing RPC logs.
7. **Add versioned SQL and documentation.** Follow migration naming/version rules; do not rewrite migrations already applied to shared environments. Update feature guides and the database contract to identify triggers as the public-record audit boundary.

## Verification

- Inserts, meaningful edits, disable/reactivate transitions, and picture-reference changes produce the expected events; no-op updates do not.
- RPC, self-profile, and direct-table writes are covered without duplicate profile events.
- Failed mutations and failed log inserts leave neither partial public changes nor success logs.
- Actor context survives self-demotion/deactivation within its transaction but does not leak into later requests or other pooled connections.
- Authenticated clients cannot spoof privileged actor/source context; trusted maintenance and manual SQL have accurate explicit attribution.
- Creation retries and credential retries do not duplicate completed events. Audit metadata remains free of secrets.

## Completion criteria

Public USER audit events originate from database triggers, existing mutation paths retain their permissions and recovery behavior, and the approach is documented for subsequent feature integrations. Credential events remain explicitly generated until a separate Auth audit design is agreed.

## Implementation status

Implemented in migration 703, the existing profile RPCs, the service-only `provision_user` RPC in migration 900, and the aggregate `restore_application` RPC. Protected context is keyed by transaction and backend connection, restored after RPC calls, and unavailable to authenticated clients. User triggers whitelist profile fields and ignore no-op updates. Initial setup and application reconstruction use distinct system attribution; the aggregate restore emits one summary event and suppresses per-entity audit events only within its protected batch context. Credential logging remains explicit in its existing RPC.

Rollback-only SQL coverage in `supabase/tests/user-audit.sql` verifies direct SQL, authenticated edits, picture-reference changes, system/manager sources, self-disable/demotion, retry deduplication, context spoofing/isolation, and rollback when an audit insert fails. No application accounts or logs are retained by those tests.
