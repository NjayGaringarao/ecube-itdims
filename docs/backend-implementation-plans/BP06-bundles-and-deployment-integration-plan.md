# BP06: Bundles and Deployment Integration

Status: Complete. Implementation is finished, and the user reports successful manual testing. Individual browser scenarios and device coverage were not separately recorded.

Connect Bundles and the Deployment map to persisted records while preserving their separate providers, decomposed components, and existing interactions. Follow the [backend roadmap](backend-implementation-plan.md), [database contract](BP00-database-contract.md), [audit pattern](BP04-audit-logging-plan.md), and [Devices integration](BP05-devices-integration-plan.md).

## Scope and boundaries

- Integrate bundle listing, search, details, creation, editing, deletion, user memberships, and device assignments.
- Integrate seeded rooms, occupied map cells, placement, deployment editing, movement, swaps, and removal.
- IT/Executive retain all existing management operations. Anonymous, inactive, TL, and Agent callers cannot read or mutate these workspaces.
- Keep each provider responsible for its own queries, drafts, pending state, dialogs, and actions. Do not introduce a centralized record store, mock-only provider, or temporary component names.
- Share backend query/transaction capabilities where both features need them; do not mount one feature provider inside the other.
- Me/storage, Dashboard integration, room administration, and the System Logs viewer remain outside this scope.

## Contract to preserve

- Bundle names are trimmed, nonempty, and case-insensitively unique. IDs and creation timestamps are database generated and immutable.
- Bundles may have no users, no devices, and no deployment. Users may belong to multiple bundles; adding a user adds a membership rather than replacing existing users.
- Preserve IDs and creation timestamps of retained memberships. Reject duplicate membership IDs in submitted selections or normalize them consistently before writing.
- Devices belong to at most one bundle. A save cannot take a device assigned elsewhere. Removing a device releases only its assignment.
- Device status and assignment remain independent; do not introduce disposal-based eligibility restrictions. Preserve nullable brand/model/serial values and all supported device types, including PSU.
- A deployment is an occupied cell containing exactly one bundle. Empty cells have no database record. Coordinates are signed integers, unique within a room and independent of viewport pixels.
- Removing a placement detaches the bundle and deletes the deployment, preserving the bundle, users, and devices. Deleting a bundle additionally removes memberships and releases devices, without deleting those users/devices.
- Preserve existing finite-map bounds, three-cell padding, coordinate stability, keyboard navigation, pan/zoom, and touch gestures. Treat bounds as presentation rules unless the contract explicitly establishes a database limit.

## 1. Establish read contracts

- Add authorized bundle list/detail queries with stable cursor pagination and literal search. Return safe relationship projections supporting `bundle.users`, `bundle.devices`, deployment details, and timestamps.
- Keep relationship counts authoritative; paginate bundles before expanding relationships so joins do not duplicate rows or distort counts.
- Load seeded rooms and a room's complete occupied-cell snapshot for the map. Do not silently paginate away occupied cells. Return bundle details together or through explicit detail queries without per-cell query loops.
- Read a consistent relationship snapshot for edit forms and map operations. Return the concurrency token with the record it represents.
- Query shared user/device/bundle pickers against persisted data, with server-side search, filters, and pagination as needed. A picker must not search only an already-loaded page.
- Preserve selected records independently of the picker page, including currently linked users/devices. Resolve usernames through the existing safe server projection; never expose Auth records or credentials.
- Bundle placement candidates are undeployed bundles. Device candidates are unassigned devices plus the edited bundle's own devices. Recheck eligibility at write time.

## 2. Harden and decompose transaction RPCs

The former combined bundle/deployment migration is replaced by individual transaction RPC migrations. Bundle and deployment audit events now belong to triggers.

- Split each public RPC into its own `9xx` migration with a purpose comment and grants. Put reusable internal helpers in `8xx`, triggers in `7xx`, and access changes in `6xx`; follow the current migration naming rules and inspect deployed history before choosing versions.
- Keep mutation RPCs service-role-only. Server actions verify the session and active management role, derive the actor, and validate inputs. RPCs independently assert that the supplied actor is an active manager; never accept a browser-supplied actor as authorization.
- Explicitly revoke direct client mutations on bundles, memberships, and deployments so clients cannot bypass transaction, validation, or concurrency rules. Preserve manager-scoped RLS reads.
- Validate required arrays, names, UUIDs, integer coordinates, enum values, room existence, and referenced records. Reject missing/deleted selections clearly rather than silently dropping them.
- Use separate action files per application operation, matching the existing Users/Devices organization. Keep validation, error mapping, and feature types in their owning feature or a narrowly scoped shared module.

| Operation | Atomic result |
| --- | --- |
| Create bundle | Create bundle and requested memberships/device assignments; optionally place it when requested by the existing workflow |
| Edit bundle | Update name, membership differences, device assignment differences, and requested placement change together |
| Place existing bundle | Create deployment and attach an undeployed bundle |
| Edit occupied cell | Save bundle contents and deployment name/type together; include any location change submitted by that workflow |
| Move deployment | Change the occupied cell while preserving its bundle and contents |
| Swap deployments | Exchange locations atomically, preserving deployment identity and contents |
| Remove placement | Detach bundle and delete its deployment |
| Delete bundle | Remove placement, memberships, and bundle; release devices |

- Composite saves must call internal helpers within one database transaction, not chain independent server-action/RPC calls that can partially succeed.
- Preserve the occupied-deployment deferred constraint. Do not offer empty deployments in the bundle selector: the existing notion of choosing an available deployment must become an explicit room/cell placement intent or existing map workflow, without inventing persistent empty cells.

## 3. Concurrency and timestamps

- Use the original bundle `updated_at` as an optimistic concurrency token for edits and destructive confirmations. Require it on updates/deletes and reject stale submissions under row locks.
- Treat deployment changes as changes to the owning bundle's revision. Compare expected deployment identity and original placement fields for moves/removal; swaps check both participants and their revisions.
- Ensure every meaningful bundle, membership, device-link, or deployment change advances the relevant bundle token. No-op saves must not fabricate revisions or audit events.
- Review the existing timestamp triggers: avoid touching unrelated bundles on no-op relationship updates and avoid duplicate touches for unchanged memberships.
- Define a consistent lock order across bundle saves, placement operations, and Devices mutations. Lock multiple bundles/deployments/devices deterministically; review existing device-audit/timestamp paths for lock inversion.
- Reject competing device claims, duplicate-cell placements, already-deployed bundles, missing records, and stale map operations. Swaps use the deferrable coordinate constraint rather than temporary invented coordinates.
- Never overwrite another client's changes or steal assignments. Preserve drafts on conflict and offer refresh/review before resubmitting. Do not automatically retry an uncertain mutation.

## 4. Extend trigger-based auditing

- Add bundle, membership, and deployment auditing using BP04's protected attribution context. Retain the existing Devices audit trigger for device assignment changes.
- Establish verified actor/source and operation context at each trusted transaction boundary; restore it afterward. Use explicit sources for Bundles and Deployment workflows so events can be correlated across affected entities.
- Emit `BUNDLE_CREATED`, `BUNDLE_UPDATED`, and `BUNDLE_DELETED`; membership changes count as bundle updates. Emit deployment created/updated/deleted events for placement, edits/moves/swaps, and removal.
- Define bundle auditing around meaningful domain changes, not timestamp-only updates. For composite operations, aggregate relationship differences into one bundle update per affected bundle and operation; avoid duplicate events caused by timestamp propagation. Direct database writes must still be audited.
- Include whitelisted before/after values and safe IDs, including added/removed users/devices and prior/new locations. Preserve historical identifiers after deletion. No-op changes emit nothing.
- Remove explicit bundle/deployment audit inserts from RPCs after trigger coverage is in place. Do not duplicate device assignment events inside bundle RPCs.
- Audit failures roll back the complete mutation. Verify deletion/cascade ordering so removed relationships and deployment details remain available to audit logic.
- Update System Log constants/types for deployment events if missing, without connecting the viewer in this step.

## 5. Connect providers and cross-feature refresh

- Replace inline records only in Bundles and Deployment; load real users/devices through authorized queries. Preserve no-prop management composition and shared picker APIs.
- Add initial loading, retryable read errors, empty/no-results states, pagination where applicable, pending indicators, and field/conflict errors. Distinguish an empty room from a failed map request.
- Prevent duplicate submissions and conflicting gestures while an operation is pending. Keep drag previews separate from persisted coordinates; render the committed result after success and restore the previous position after failure.
- Preserve drafts across resizing and failed saves. Keep deletion/removal confirmations open on failure. Cancel gestures on room changes and prevent late responses from replacing the newly selected room or edit target.
- Refresh authoritative details and affected queries after commit. Maintain selection when its record still exists; clear it after confirmed deletion.
- Use route/query invalidation plus provider reloads on mount, window focus, and relevant successful mutations to refresh separate workspaces. Refresh open pickers before relying on availability; database checks remain authoritative. Do not introduce a centralized frontend store or require realtime subscriptions.
- Refresh Devices assignment labels and availability after external changes using its existing reload boundary. Keep each feature's filters, cursor, and draft state independent.
- On an uncertain response, reconcile against persisted data before offering another mutation. Never display success based only on a local state change.

## 6. Documentation and migration delivery

- Update generated database types after schema/RPC changes, and align application contracts with the actual response shapes.
- Update the database contract with the chosen concurrency and audit behavior. Update feature READMEs to remove obsolete fixture/reset and available-empty-deployment descriptions.
- Update database setup/reference links and the roadmap to point to this plan. Keep remaining UI work in the [UI/UX enhancement backlog](../uiux-enhancement-implementation-plans/uiux-enhancement-backlog.md).
- Edit original migrations only where the current initial-schema workflow permits it; use forward migrations for shared applied history. Do not reset data or rewrite migration history as part of implementation verification without authorization.

## Verification and completion criteria

- SQL checks: relationship uniqueness, membership timestamp preservation, empty/undeployed bundles, optional device details, placement integrity, deletion cleanup, and atomic swaps.
- Concurrent-session checks: two bundles claim one device; two placements claim one cell; competing edits/deletion/moves/swaps; interaction with a concurrent Devices mutation. Verify no partial writes and actionable conflicts.
- Security checks: anonymous/TL/Agent/inactive callers, forged action inputs, unauthorized direct table writes, and RPC execution grants. Verify active IT/Executive success through both workspaces.
- Audit checks: actor/source attribution, correlated relationship events, no-op suppression, direct-write coverage, cascade deletion details, existing Device event compatibility, and complete rollback on audit failure.
- Browser checks: persisted create/reload/edit/delete, multiple users, assignment pickers, cross-workspace refresh, pagination/search, responsive draft preservation, failed requests, stale confirmations, and desktop/touch map placement/move/swap/removal.
- Run TypeScript, lint, and relevant existing grid/domain tests. Use isolated fixtures and rollback/cleanup; do not reset the working database. Document any checks blocked by the environment.

Complete when both workspaces use persisted records, all composite writes are authorized and atomic, concurrent conflicts cannot overwrite newer state, audit events are trigger-generated, and existing map interactions and independent provider ownership are preserved.

## Implementation and validation

Implemented independent persisted providers, authorized actions, server-side bundle search/cursors, complete relationship snapshots, individual transaction RPCs, revision checks, aggregate bundle audit triggers, deployment audit triggers, and refresh/error/pending UI. New placements use the map; bundle forms preserve or clear existing placements. Existing shared pickers search complete loaded snapshots, avoiding page-limited results; independent picker pagination remains a scaling option.

Verified TypeScript, ESLint (existing unrelated warnings remain), rollback-only SQL lifecycle/audit/security checks, and concurrent-session device-claim/cell/stale-edit/Device-write/swap-versus-move/stale-delete checks. The complete migration set replayed in a disposable local database, and generated types came from that schema. The working application database and its migration history were not changed.

The user subsequently tested the implementation and reported that it works well. This is manual acceptance feedback, not an automated browser-test result or confirmation of every desktop/touch scenario listed above.

The earlier production build attempt was blocked by Google Fonts network fetch failures. Automated domain/browser checks that were absent from the checkout are not reported as passing.
