# Devices Backend Integration Plan

Part 5 of the [backend implementation plan](backend-implementation-plan.md). Replace Devices' inline records and local mutations with persisted inventory operations, following [BP04's trigger-based auditing](BP04-audit-logging-plan.md).

## Scope and access

- Active IT/Executive users can list, search, view, create, edit, and delete devices. Enforce this on the server and in database permissions, including direct requests.
- TL/Agent, inactive users, and anonymous requests receive no inventory access through this feature. Dashboard data integration remains deferred.
- Keep asset IDs manually editable during creation and immutable afterward. Roles, device types, conditions, and statuses continue using their existing constants/enums.
- Creating a device leaves bundle_id null. Editing device details preserves the database's current assignment; do not accept assignment changes from the device form.
- Bundle assignment workflows belong to the later Bundles/Deployment integration. Their independent providers and inline records remain unchanged.

## Existing behavior to preserve

- Search and type, status, and Available/On Use filters; xs Select controls and compact list spacing.
- Available means unbundled; On Use means bundled. Status remains a separate filter. Do not add a stored availability flag or silently detach devices when status changes.
- List subtitles show serial number followed by the actual bundle name, separated by ` | ` when assigned. Join real bundle records instead of retaining the provider's sample bundle lookup.
- Responsive view/create/edit grids, reusable device icons, confirmation before deletion, and drafts that survive resizing.
- Deletion removes the device, including an assigned device, without deleting its bundle, deployment, or users. Disposal normally preserves the record through status changes; do not add a new deletion restriction implicitly.

## Implementation sequence

### 1. Define inputs, results, and validation

- Separate editable device inputs from read DTOs containing bundle_id and nullable bundle details. Do not trust a submitted bundle_id or allow updates to the asset ID.
- Use feature-local validation for required trimmed ID, brand, model, and serial fields, existing form length limits, and supported enum values. Shared regex patterns belong in `src/constants/regex.ts` when needed; do not invent an asset-ID format beyond the current contract.
- Keep serial uniqueness case-insensitive and business-ID uniqueness consistent with its database primary key. Loaded-page duplicate checks cannot establish uniqueness; return database conflicts as readable field errors.
- Define structured success, field/general error, not-found, and stale-edit results. Device writes are database transactions; they do not need the Auth provisioning/recovery machinery used for Users.

### 2. Implement bounded reads

- Add separate action files: `list-devices.ts` and `get-device.ts`. Each verifies the current active IT/Executive actor before reading data.
- Query real devices with nullable bundle details. Support case-insensitive ID/type/brand/model/serial search, type/status/availability filters, and cursor pagination against the whole dataset.
- Order by immutable asset ID and use a matching cursor. Reset pagination after query/filter changes, debounce search, and discard stale responses.
- Fetch the selected device independently of the loaded list page. Handle deletion or changes by another administrator without showing stale data as saved truth.
- Show accurate loaded counts or query-derived totals; never imply that a loaded page is the complete inventory.

### 3. Persist create, update, and delete

- Add one file per action: `create-device.ts`, `update-device.ts`, and `delete-device.ts`. Keep reusable validation/types/error mapping within Devices; obtain actor identity from App Shell's verified session boundary.
- Use one RPC migration file per operation, with purpose comments and grants alongside the function. Check management permission inside mutation RPCs as well as server actions; never trust submitted actor IDs. Service-role calls, if used, must receive a server-derived actor after authorization.
- Create with an explicit asset ID and null bundle_id. Reject duplicate IDs/serial numbers; do not silently upsert existing inventory.
- Lock the target for update/delete and compare the original editable fields and assignment snapshot to detect stale operations. Re-read current assignment and preserve it during edits rather than writing the client's copy back.
- Keep deletion confirmation open after a failed request. If a concurrent assignment/edit changed the record, reject the stale delete and require refreshed confirmation.
- Return authoritative saved data only after commit. Prevent double submissions; for uncertain responses, reload the record/list before retrying rather than assuming success or failure.
- Review current direct device-write grants. Enforce required validation/concurrency through the approved RPC path instead of leaving a client-write bypass. Keep manager-scoped RLS reads and deny nonmanager access.

### 4. Extend trigger-based audit logging

- Reuse BP04's protected transaction/connection attribution mechanism. Generalize its internal helper names/source handling where necessary for multiple features, retaining existing Users behavior rather than duplicating context storage per entity.
- Keep entity-specific audit triggers and whitelist device fields: type, brand, model, serial_no, condition, status, and bundle_id. Asset ID is a safe event identifier, not an editable field.
- INSERT emits `DEVICE_CREATED`; meaningful UPDATE emits `DEVICE_UPDATED`; a status transition additionally emits `DEVICE_STATUS_CHANGED`. No-op updates emit nothing.
- Add `DEVICE_DELETED` to SystemLogTypeEnum and matching frontend constants for the existing deletion capability. DELETE records the removed device ID, relevant prior values, and previous bundle ID while preserving historical identifiers.
- Assignment changes made through other database paths must also be observed by the device trigger. Later bundle integration will correlate related events without duplicating device logs inside bundle RPCs.
- Mutations establish verified attribution, then restore context. Triggers insert audit events in the same transaction; audit failure rolls back the device change. Direct administrative SQL uses explicit system/unattributed attribution.
- Do not insert device audit logs explicitly in actions or mutation RPCs. Keep existing explicit Auth credential logging unchanged.

### 5. Connect the provider and UI

- Remove only the Devices provider's inline devices and sample bundle lookup. Keep `DevicesManagement` as no-prop composition; children continue consuming `useDevices()`.
- The provider owns query/filter/pagination state, selected details, drafts, deletion confirmation, pending operations, and notices. Do not introduce a centralized frontend record store.
- Add initial loading, retryable read errors, no-results, load-more, field errors, mutation pending states, and independent detail refreshes. Disable conflicting actions while writes are pending.
- Preserve drafts on failure and responsive resizing. Clear them when the editing session ends or succeeds, and replace preview notices with confirmed backend outcomes.
- After successful writes, refresh Devices data while preserving selection where appropriate. Retain the current create-success filter reset behavior. Define later cross-feature refreshes at integration boundaries without converting other providers now.

## Device bootstrap script

Add `scripts/bootstrap/devices.mjs` to load initial device inventory, following the existing `scripts/bootstrap/users.mjs` tooling conventions. Provide an example input file and document how to run it.

- Validate device inputs using the inventory rules and create devices without bundle assignments.
- Keep privileged credentials local to the script and record bootstrap writes through the device audit triggers with explicit system attribution.
- Report invalid or duplicate records clearly and avoid silently overwriting existing inventory on reruns.

## Database and migration work

- Follow the repository's category conventions: enum/schema changes, trigger helpers, access policies, and individual RPC files. Inspect local/shared history before assigning versions; do not renumber already-shared migrations.
- Add the deletion enum value before functions that use it, using a separate migration transaction. Update generated database types and feature constants afterward.
- Reuse existing primary-key, serial uniqueness, text, enum, and bundle FK constraints. Add query indexes only where actual search/filter/pagination queries need them.
- Preserve nullable device assignment and existing bundle timestamp behavior. Audit-context generalization must retain Users attribution, self-disable handling, and credential retry behavior.

## Verification

- Create, reload, edit all supported fields, change status, and delete persist correctly for IT/Executive.
- Anonymous/TL/Agent/inactive clients cannot read or mutate inventory, including forged action/RPC requests.
- Search/filter/pagination query the whole dataset; assigned devices show real bundle names; stale requests do not replace newer results.
- Duplicate IDs and case-insensitive serials, invalid enums, identity/assignment tampering, stale edits/deletes, and concurrent conflicting writes fail clearly.
- Updates preserve current bundle assignments; status changes do not detach devices; deleting an assigned device preserves its bundle/deployment/users.
- Every write path produces the intended trigger events without duplicate/no-op logs. Failed mutations or log inserts leave neither partial changes nor success events. Actor context cannot be spoofed or leak between transactions.
- Regression-check Users audit attribution after any shared database-helper changes.
- Drafts survive resizing; failure preserves inputs/confirmation; successful requests show authoritative saved data.

Use temporary local records and rollback-only SQL where possible. Run targeted SQL/browser checks, TypeScript, lint, and a production build. Do not repopulate or reset shared environments for tests.

## Completion criteria

Devices uses real backend data for listing, filtering, creation, editing, and deletion, with manager authorization, concurrency checks, and trigger-generated audit events. Other feature persistence and the dashboard remain outside this step.

## Implementation status

Implemented with feature-local server actions, persisted provider reads/writes, bounded inventory queries, stale-snapshot checks, and migrations 704, 800?803, and 910?914. Device auditing reuses the protected Users context without replacing credential logging. `scripts/bootstrap/devices.mjs` and `scripts/bootstrap/devices.example.json` support initial unassigned inventory loading without overwrites. Bundles, Deployment, and Dashboard persistence remain deferred.

Verification lives in `supabase/tests/device-integration.sql` and the local-only `tests/devices.playwright.config.ts` browser suite. Apply the new migrations to each target before using the integrated Devices UI; no remote migrations are applied by this implementation.
