# System Log Interpretation and Export Plan

Status — Implemented.

The approved activity-filter and export-audit follow-up adds grouped filters and records successful System Logs CSV exports as `SYSTEM_LOGS_EXPORTED`, Devices and Bundles CSV exports as `DEVICES_EXPORTED` and `BUNDLES_EXPORTED`, and successful local reconstruction backups as `APPLICATION_BACKED_UP`. Search text and backup paths are not retained in event metadata.

Turn persisted system-log metadata into stable, readable English for the System Logs workspace and for manager-only exports. Preserve the structured metadata as the audit source of truth, enrich future audit events with historical display labels, and keep interpretation in application code rather than embedding prose in database triggers.

## Goals

- Replace raw metadata as the primary System Logs presentation with event-specific English descriptions.
- Capture the names needed to explain future events without resolving mutable current records.
- Export every record matching the approved filters, not only the currently loaded page.
- Keep IDs alongside names so descriptions remain unambiguous when names are duplicated or changed.
- Continue treating system logs as immutable, append-only records.

## Non-goals

- Do not replace structured metadata with generated prose.
- Do not merge distinct audit records into one event. Operations such as disabling a user or changing a device status can legitimately emit multiple records.
- Do not resolve current users, bundles, rooms, or other records while interpreting historical events.
- Do not add PDF generation in the first implementation. CSV is the initial export format; a formatted report can consume the same interpreter later.
- Do not introduce a new centralized frontend store or move system-log state outside the feature.

## Current behavior

The System Logs feature reads persisted `public.system_log` records with manager-scoped RLS and displays `metadata` as formatted JSON. Supported event types are:

- `USER_CREATED`, `USER_UPDATED`, and `USER_DISABLED`
- `DEVICE_CREATED`, `DEVICE_UPDATED`, `DEVICE_STATUS_CHANGED`, and `DEVICE_DELETED`
- `BORROW_CREATED` and `BORROW_RESOLVED`
- `BUNDLE_CREATED`, `BUNDLE_UPDATED`, and `BUNDLE_DELETED`
- `DEPLOYMENT_CREATED`, `DEPLOYMENT_UPDATED`, and `DEPLOYMENT_DELETED`
- `SYSTEM_RESTORED`, `STICKER_BATCH_PRINTED`, `SYSTEM_LOGS_EXPORTED`, `DEVICES_EXPORTED`, `BUNDLES_EXPORTED`, and `APPLICATION_BACKED_UP`

Existing producers preserve identifiers and before/after values, but attribution normally contains only `actor_id`. Deployment snapshots contain `room_id` without the room name. Borrow events contain source and receiving bundle IDs without names or member snapshots. Bundle membership snapshots contain user IDs without names.

## Architecture decision

Database triggers and trusted RPCs record immutable facts and historical labels. A pure TypeScript interpreter validates those facts and generates English output.

```text
Authorized mutation
  -> trigger/RPC captures facts and historical labels
  -> public.system_log stores immutable metadata
  -> TypeScript interpreter produces structured English
  -> detail UI and CSV export use the same interpretation
```

Do not store an English description in the database. Wording, grammar, formatting, and future localization can then improve without changing audit history. If a future compliance requirement needs the exact rendered wording preserved at event time, add a separate rendered snapshot while retaining the structured metadata.

## Metadata contract

Update the owning migrations directly so every newly reset database uses one definitive metadata shape. Keep the established top-level identifiers used by search, deduplication, and operation correlation.

### Attribution

Every new event records both actor identity and the historical actor label when a human actor exists:

```json
{
  "actor_id": "2026-11-0001",
  "actor_name": "Maria Santos",
  "source": "borrow-management",
  "operation_id": "00000000-0000-0000-0000-000000000000"
}
```

The name is captured when trusted audit context is established, before the mutation. This matters when a self-service profile action changes the actor's own name. System sources keep `actor_id` and `actor_name` null.

Supported source labels are interpreted as follows:

| Stored source | English label |
| --- | --- |
| `me` | My Profile |
| `users-management` | Users management |
| `devices-management` | Devices management |
| `bundles-management` | Bundles management |
| `borrow-management` | Borrow management |
| `deployment-management` | Deployment management |
| `initial-provisioning` | initial provisioning process |
| `application-restore` | application restore process |
| `authenticated` | authenticated application request |
| `service-role` | system service |
| `manual-sql` | manual database operation |

Unknown sources remain printable as a normalized label and must not make interpretation fail.

### User snapshots

User events add `user_name` alongside `user_id`. For a profile rename, `user_name` identifies the subject after the mutation while `changes.name.old` and `changes.name.new` preserve the transition. Credential events also capture `user_name`, because they otherwise have no profile change object.

```json
{
  "user_id": "2026-11-0002",
  "user_name": "Juan Dela Cruz",
  "stage": "credentials",
  "kind": "password"
}
```

Never include passwords, hashes, Auth tokens, email confirmation tokens, recovery receipts, or other secrets.

### Bundle snapshots

Keep the existing bundle name, deployment ID, device IDs, and membership timestamps. Add the historical user name to each membership snapshot:

```json
{
  "name": "AG-PC01",
  "deployment_id": null,
  "users": [
    {
      "user_id": "2026-11-0002",
      "user_name": "Juan Dela Cruz",
      "created_at": "2026-11-20T00:00:00Z"
    }
  ],
  "devices": ["M-0001"]
}
```

Bundle diffs compare memberships by `user_id`, not by name or timestamp. Device assignments compare device IDs. A name change alone does not imply membership removal and re-addition.

### Deployment snapshots

Add `room_name` to both the `old` and `new` deployment snapshots while retaining `room_id`:

```json
{
  "deployment_id": "00000000-0000-0000-0000-000000000000",
  "old": {
    "room_id": "00000000-0000-0000-0000-000000000001",
    "room_name": "Area 1",
    "name": "Workspace 001",
    "coordinate_x": 1,
    "coordinate_y": 4,
    "type": "WORKSTATION"
  },
  "new": {
    "room_id": "00000000-0000-0000-0000-000000000002",
    "room_name": "Area 2",
    "name": "Workspace 001",
    "coordinate_x": 3,
    "coordinate_y": 5,
    "type": "WORKSTATION"
  }
}
```

Read each room label in the mutation transaction. Do not resolve it later from the current `room` row.

### Borrow snapshots

Borrow events capture the individual device-borrow ID, request/operation ID, event-time device attributes, source and receiving bundle IDs, and their names/member snapshots. Existing events may still carry the retired `bundle_pair_id`; readers use `borrow_id` as the individual row identifier and do not resolve historical values from current entities.

```json
{
  "borrow_id": "00000000-0000-0000-0000-000000000000",
  "request_id": "00000000-0000-0000-0000-000000000004",
  "device_id": "M-0001",
  "device": {
    "id": "M-0001",
    "type": "MACHINE",
    "brand": "Example",
    "model": "Model 1",
    "serial_no": "SERIAL-1",
    "condition": "GOOD",
    "status": "INVENTORY",
    "bundle_id": "00000000-0000-0000-0000-000000000002"
  },
  "source_bundle_id": "00000000-0000-0000-0000-000000000002",
  "source_bundle": {
    "id": "00000000-0000-0000-0000-000000000002",
    "name": "AG-PC01",
    "members": [
      {
        "user_id": "2026-11-0002",
        "user_name": "Juan Dela Cruz"
      }
    ]
  },
  "receiving_bundle_id": "00000000-0000-0000-0000-000000000003",
  "receiving_bundle": {
    "id": "00000000-0000-0000-0000-000000000003",
    "name": "IT-PC01",
    "members": [
      {
        "user_id": "2026-11-0001",
        "user_name": "Administrator"
      }
    ]
  },
  "created_at": "2026-12-01T10:00:00Z",
  "resolved_at": null,
  "event_at": "2026-12-01T10:00:01Z",
  "actor_id": "2026-11-0001",
  "actor_name": "Administrator",
  "operation_id": "00000000-0000-0000-0000-000000000004",
  "source": "borrow-management"
}
```

When `source_bundle_id` is null, `source_bundle` is null and the interpreter calls the source **unallocated inventory**. Member arrays are ordered by user ID to keep metadata deterministic. The event snapshots membership at the time that event is recorded; later membership changes do not alter history.

## Interpreter contract

Add a pure, feature-local interpreter that accepts a `SystemLog` and returns structured presentation data:

```ts
type InterpretedSystemLog = {
  summary: string;
  details: string[];
  actor: string;
  source: string;
  targetId: string | null;
  operationId: string | null;
  complete: boolean;
};
```

- `summary` is the primary English sentence.
- `details` contains field changes or supporting facts without raw JSON syntax.
- `actor` contains a historical name and ID when available.
- `source` contains the normalized operation source.
- `targetId` supports export and diagnostics.
- `complete` is false when required metadata is missing or malformed and a safe fallback was used.

Use runtime guards per event family. Never cast arbitrary JSON directly into an event-specific shape. The interpreter must not throw for partial or malformed metadata.

Keep raw metadata available through a secondary diagnostic disclosure in the detail UI. It is not the primary description and is not included in the normal CSV export.

## English output design

Identifiers are formatted as code in the UI and plain text in CSV. Names use normal text. Enum values use the existing shared enum-label conventions, including `FOR_DISPOSAL` as “For Disposal”, `NETWORK_CABINET` as “Network Cabinet”, and `TL` as “Team Leader”.

### Users

#### `USER_CREATED`

> User Juan Dela Cruz (`2026-11-0002`) was created by Maria Santos (`2026-11-0001`) as an Agent.

For system provisioning:

> User Juan Dela Cruz (`2026-11-0002`) was created by the provisioning process as an Agent.

#### `USER_UPDATED` — profile stage

> User Juan Dela Cruz (`2026-11-0002`) was updated by Maria Santos (`2026-11-0001`)

Possible detail lines include:

- Name changed from “Juan Dela Cruz” to “Juan Cruz”.
- Role changed from Agent to Team Leader.
- Status changed from Active to Inactive.
- Profile picture was added, replaced, or removed.

#### `USER_UPDATED` — credentials stage

> Juan Dela Cruz (`2026-11-0002`) changed their password.

For manager-initiated changes:

> Maria Santos (`2026-11-0001`) updated the credentials of Juan Dela Cruz (`2026-11-0002`).

Require credential events to record their kind. If malformed metadata omits it, use “credentials” rather than guessing username or password.

#### `USER_DISABLED`

> Juan Dela Cruz(`2026-11-0002`) was disabled by Maria Santos (`2026-11-0001`).

Include other changes from the same transaction as details. Keep the companion `USER_UPDATED` event as a distinct record.

### Devices

#### `DEVICE_CREATED`

> Device `M-0001` was added by Maria Santos (`2026-11-0001`).


#### `DEVICE_UPDATED`

> Device `M-0001` was updated by Maria Santos (`2026-11-0001`).

Possible detail lines include:

- Condition changed from Good to Fair.
- Serial number changed from “ABC-001” to “ABC-002”.


#### `DEVICE_STATUS_CHANGED`

> Maria Santos (`2026-11-0001`) changed device `M-0001` from Inventory to For Disposal.

Keep the companion `DEVICE_UPDATED` event as a distinct record.

#### `DEVICE_DELETED`

> Device `M-0001` was deleted by Maria Santos (`2026-11-0001`).

Details describe its last recorded properties.

### Borrows

Borrow wording distinguishes the official source, temporary recipient, and administrative actor. A bundle member is not assumed to be the administrator who recorded the action.

#### `BORROW_CREATED`

One source member and one receiving member:

> Device `M-0001` was borrowed by Administrator (`IT-PC01`) from Juan Dela Cruz (`AG-PC01`).

Multiple source or receiving members:

> Device `M-0001` was borrowed by Administrator and Maria Santos (`IT-PC01`) from Juan Dela Cruz and Ana Reyes (`AG-PC01`).

Source bundle without members:

> Device `M-0001` was borrowed by Administrator (`IT-PC01`) from “Spare Machines” (`SPARE-01`).

Unallocated source:

> Device `M-0001` was borrowed by Administrator (`IT-PC01`) from unallocated inventory.

Receiving bundle without members:

> Device `M-0001` was borrowed by bundle “IT-PC01” from Juan Dela Cruz (`AG-PC01`).

Supporting attribution remains separate:

> Recorded by Maria Santos (`2026-11-0001`) through Borrow management.

#### `BORROW_RESOLVED`

> Device `M-0001` was returned by Administrator (`IT-PC01`) to Juan Dela Cruz (`AG-PC01`).

For unallocated inventory:

> Device `M-0001` was returned by Administrator (`IT-PC01`) to unallocated inventory.

Use “and” between two members. For three or more, use comma-separated names with “and” before the last name. If a member name is unavailable, fall back to the user ID. Do not use current bundle membership to fill missing historical names.

### Bundles

#### `BUNDLE_CREATED`

> Bundle “AG-PC01” was created by Maria Santos (`2026-11-0001`) with 2 users and 5 devices.

Details list the recorded user names with IDs, device IDs, and deployment when present.

#### `BUNDLE_UPDATED`

> Bundle “AG-PC01” was updated by Maria Santos (`2026-11-0001`).

Possible detail lines include:

- Renamed from “AG-PC01” to “AG-PC02”.
- Added Juan Dela Cruz (`2026-11-0002`).
- Removed Ana Reyes (`2026-11-0003`).
- Added devices: `M-0001` and `KB-0001`.
- Removed device: `M-0002`.
- Deployed to deployment `<ID>`, moved between deployments, or removed from deployment.

#### `BUNDLE_DELETED`

> Bundle “AG-PC01” was deleted by Maria Santos (`2026-11-0001`).

Details describe its final recorded users, devices, and deployment.

### Deployments

#### `DEPLOYMENT_CREATED`

> Workspace “Workspace 001” was deployed in Area 1 at cell (-1, 1).

#### `DEPLOYMENT_UPDATED`

Movement within one room:

> Workspace “Workspace 001” was moved within Area 1 from cell (-1, 1) to cell (2, 4).

Movement between rooms:

> Workspace “Workspace 001” was moved from Area 1, cell (-1, 1), to Area 2, cell (2, 4).

Other details can describe a workspace rename or deployment type change. When several fields change together, use a general summary followed by individual detail lines.

#### `DEPLOYMENT_DELETED`

> Workspace “Workspace 001” was removed from Area 1, cell (-1, 1).

If malformed metadata lacks `room_name`, show `room <ID>` rather than resolving the current room.

## Fallback behavior

Interpretation is best-effort and must preserve access to every record.

1. Parse according to the event type.
2. Use names when the event captured them.
3. Fall back to recorded IDs when names are unavailable.
4. Use the stored title and normalized event label when the event-specific target cannot be identified.
5. Set `complete: false` and provide a neutral diagnostic detail such as “Some historical event details are unavailable.”
6. Keep raw metadata accessible in the diagnostic disclosure.

Example fallback:

> A Device Updated event was recorded for device `M-0001`.

The interpreter never fabricates names, relationships, or field changes.

## System Logs UI

- Keep the existing list title and event-type annotation initially. A later enhancement may use the interpreted summary as the list subtitle after measuring readability and line length.
- Replace the primary Metadata block in the detail panel with:
  - English summary
  - event-specific detail lines
  - actor and source
  - created date
  - event type and system-log ID
- Place raw JSON in a collapsed “Technical metadata” disclosure for diagnostics.
- Keep the panel read-only and preserve the existing responsive management layout.
- Add an Export action to the System Logs management view. Export state and errors remain owned by the System Logs feature.

## CSV export

The first export format is UTF-8 CSV. It exports all records matching the approved export filters rather than only the records loaded in the provider.

Columns:

1. `Date and time`
2. `Event type`
3. `Summary`
4. `Details`
5. `Actor`
6. `Source`
7. `Target ID`
8. `Operation ID`
9. `System log ID`

`Details` joins individual detail lines with line breaks inside one properly quoted CSV cell. Dates use Asia/Manila and include the UTC offset in an unambiguous export representation.

### Export filters

The export starts from the active search query, event type, and sort order. Add an export dialog with optional inclusive start and end dates in Asia/Manila. Validate and convert those boundaries on the server. An empty date range means all matching history within the export limit.

### Export boundary

Use an authenticated Node route handler for the downloadable response rather than a Server Action. The route:

1. Resolves the verified active actor from the session.
2. Requires IT or Executive access.
3. Validates the same search, type, sort, and date filters at the server boundary.
4. Reads matching records through an approved bounded RPC or authenticated RLS query.
5. Interprets every row with the same pure TypeScript interpreter used by the UI.
6. Returns a private, non-cacheable attachment.

Do not send client-supplied actor IDs and do not expose the service key. Do not add a generic export proxy.

Set an explicit initial maximum of 10,000 records. If more records match, reject the export without silently truncating it and ask the user to narrow the dates or filters. Revisit streaming or background export only when measured history requires it.

### CSV safety

- Apply RFC 4180 quoting for commas, quotes, CR/LF, and embedded line breaks.
- Prevent spreadsheet formula execution for text cells beginning with `=`, `+`, `-`, or `@`.
- Use a deterministic filename containing the Manila calendar date, for example `system-logs-2026-11-20.csv`.
- Set `Content-Type: text/csv; charset=utf-8`.
- Set `Content-Disposition: attachment` with a safe filename.
- Set `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
- Do not include raw metadata, secrets, or credential material.

Successful System Logs, Devices, and Bundles CSV responses are preceded by one authenticated, manager-checked event (`SYSTEM_LOGS_EXPORTED`, `DEVICES_EXPORTED`, or `BUNDLES_EXPORTED`). The local reconstruction backup script records one system-attributed `APPLICATION_BACKED_UP` event only after the archive has been written. Failed or over-limit exports are not recorded as successful exports. Event metadata contains result counts and relevant categories/filters, but not search text, backup paths, or exported contents.

## Database implementation

The SQL work affects audit attribution and event snapshots, not the public `system_log` table shape.

- Extend the protected audit context to retain `actor_name` captured before a mutation.
- Update audit-context set and restore helpers together so nested operations preserve attribution correctly.
- Update user audit generation to record the target `user_name` and actor name.
- Update credential audit writers to record target and actor names without credential contents.
- Update device audit generation to include actor name.
- Update `private.bundle_snapshot` so membership objects contain historical user names.
- Update bundle and deployment attribution to include actor name.
- Update deployment audit snapshots to join the historical room name for both old and new room IDs.
- Update borrow audit generation to snapshot both bundle names and their ordered member names.
- Preserve operation IDs, source values, target IDs, existing deduplication keys, and no-op suppression.

This database remains in reset-based initial development. Modify the owning migrations directly instead of adding corrective forward migrations. Rebuild the disposable local database during verification so the resulting migration sequence is tested from a clean state.

## Application implementation

Keep all interpretation and export presentation under `src/features/system-logs/` except for reusable enum labeling already owned by Shared.

Suggested responsibilities:

- `lib/interpret.ts`: public dispatcher and fallback behavior.
- `lib/metadata.ts`: runtime guards and metadata readers.
- `lib/interpreters/`: event-family interpreters for users, devices, borrows, bundles, and deployments if decomposition is warranted.
- `lib/csv.ts`: CSV cell safety, escaping, headers, and row construction.
- `actions` or server library: authorized bounded export reads.
- System-log detail component: English output and technical-metadata disclosure.
- Export dialog/component: filters, pending state, download initiation, and errors.
- Route handler: authenticated file response.

Do not couple shared UI primitives to the System Logs context. The export dialog consumes values and callbacks from the owning feature.

## Verification

### Interpreter tests

- Cover all supported event types.
- Cover human actors, every system source, null actors, and unknown sources.
- Cover one, multiple, and zero members on both sides of a borrow.
- Cover unallocated inventory and malformed borrow records without bundle names.
- Cover room movement within one room, between rooms, rename-only changes, and missing room names.
- Cover bundle membership/device additions and removals without treating renamed users as new memberships.
- Cover profile-picture add, replace, and remove wording.
- Cover credential events with and without `kind`.
- Cover malformed, partial, and extra metadata without throwing.
- Verify enum labels, singular/plural grammar, lists, null handling, and deterministic output.

### Database tests

- Verify every event includes the expected historical labels.
- Rename a user after an event and confirm the prior event metadata is unchanged.
- Rename a room after a deployment event and confirm the prior room label is unchanged.
- Change bundle membership after a borrow event and confirm the prior member snapshot is unchanged.
- Verify self-name changes retain the actor name captured before mutation and the target old/new names.
- Verify system-attributed maintenance events have null human attribution and useful source labels.
- Verify audit failure still rolls back the owning public mutation.
- Verify no-op writes still emit no event and credential deduplication still works.
- Verify no secrets enter metadata.

### Export tests

- Deny anonymous, inactive, Team Leader, and Agent requests.
- Allow active IT and Executive users.
- Verify search, activity category, sort, Manila date boundaries, and the 10,000-record limit.
- Verify export includes records beyond the first UI page.
- Verify headers, filename, encoding, quoting, line breaks, and formula-injection protection.
- Verify malformed historical metadata produces a safe fallback row instead of aborting the file.
- Verify raw metadata and credential secrets are absent.
- Verify concurrent new logs do not duplicate or skip rows within the export's chosen read strategy.

### UI checks

- Verify readable details on desktop and mobile dialogs.
- Verify the technical metadata disclosure remains available but collapsed.
- Verify export pending, empty, failure, over-limit, and successful download states.
- Verify changing filters during an export does not mislabel the downloaded filter snapshot.
- Run TypeScript, focused ESLint, database checks, interpreter tests, and browser checks against a freshly reset disposable local database.

## Delivery order

1. Approve the English templates and definitive metadata shapes.
2. Update the owning migrations to implement historical label capture.
3. Add runtime metadata guards and the pure interpreter with focused tests.
4. Replace the primary raw-metadata detail view with interpreted output.
5. Add the bounded manager-only export read and CSV serializer.
6. Add the export dialog and authenticated download route.
7. Verify malformed-data fallback, authorization, historical accuracy, CSV safety, and responsive behavior.
8. Update the System Logs README and stable database contract with the accepted metadata snapshot rules.

## Acceptance criteria

- Every supported event has a deterministic English interpretation.
- Future events capture actor names, target user names, room names, bundle names, and relevant bundle-member snapshots alongside IDs.
- Partial or malformed events remain readable through ID-based fallbacks without fabricated current names.
- Borrow descriptions identify the device, recipient members and bundle, source members and bundle or unallocated inventory, and the separate administrative actor.
- UI details and CSV rows use the same interpreter.
- Exports include all matching records within the explicit limit, enforce manager access on the server, and never silently truncate.
- Raw metadata remains immutable and available for diagnostics but is not the normal human-facing output.
- No secrets or current-state lookups compromise historical accuracy.
