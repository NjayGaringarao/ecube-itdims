# Bundles CSV Export Plan

Status — Implemented.

Add a manager-only CSV export to the Bundles workspace. The export produces one row per bundle, includes every record matching the active bundle search and deployment filter, and groups official user/device assignments into a fixed, spreadsheet-friendly column layout. It does not depend on which bundle pages are currently loaded in the provider.

## Goals

- Export the complete filtered bundle result, not only the current 25-row page.
- Produce one deterministic row per bundle.
- Present users as `(User ID) User Name` values.
- Place workstation device IDs into dedicated type columns.
- Preserve all remaining assigned device types through an `Others` catch-all column.
- Use official bundle assignments as the source of truth so a device appears in at most one exported bundle row.
- Reuse the application's authorization, CSV safety, filtering, and UI conventions.

## Non-goals

- Do not export temporary receiving-bundle relationships from device borrowing.
- Do not add room, deployment, bundle ID, timestamps, device status, condition, brand, model, serial number, or borrowing annotations to the initial format.
- Do not export unassigned inventory because it has no official bundle.
- Do not add PDF, XLSX, import, scheduled export, or email delivery.
- Do not change bundle, membership, device, or borrowing table relationships.
- Do not load every bundle into the client provider to build the file.

## CSV contract

The columns are fixed and ordered as follows:

| Position | Header | Source |
| --- | --- | --- |
| 1 | `Bundle Name` | Current `bundle.name`. |
| 2 | `(User ID) User Name` | All current `user_bundle` memberships, formatted as `(id) name`. |
| 3 | `Machine` | Officially assigned `MACHINE` device IDs. |
| 4 | `Keyboard` | Officially assigned `KEYBOARD` device IDs. |
| 5 | `Mouse` | Officially assigned `MOUSE` device IDs. |
| 6 | `Headset` | Officially assigned `HEADSET` device IDs. |
| 7 | `Power Supply` | Officially assigned `PSU` device IDs. |
| 8 | `Webcam` | Officially assigned `WEBCAM` device IDs. |
| 9 | `Chairs` | Officially assigned `CHAIR` device IDs. |
| 10 | `Others` | Every assigned device type without a dedicated column. |

Example:

```csv
"Bundle Name","(User ID) User Name","Machine","Keyboard","Mouse","Headset","Power Supply","Webcam","Chairs","Others"
"AG-PC01","(2026-11-0002) Juan Dela Cruz","M-0001","K-0001","MS-0001","H-0001","PSU-0001","WC-0001","CH-0001; CH-0002","Router: R-0001; Switch: SW-0001"
```

### Multiple and missing values

- Join multiple users or devices within one cell using `; `.
- Sort users by user ID.
- Sort devices in dedicated columns by device ID.
- Sort `Others` first by stored device type and then by device ID.
- Format `Others` entries as `<Readable Type>: <Device ID>`, for example `Network Cabinet: NC-0001`.
- Leave a cell empty when the bundle has no value for that column.
- A bundle with no users and no devices still receives a row containing its name and blank relationship cells.

### `Others` behavior

The catch-all must be based on exclusion from the dedicated mapping rather than a second fixed allowlist. The current values placed in `Others` are:

- `ROUTER`
- `SWITCH`
- `FIREWALL`
- `LOAD_BALANCER`
- `NETWORK_CABINET`

Any future valid device type without a dedicated column must also appear in `Others` after its application enum/types are updated. Do not silently drop it.

### Official assignment semantics

Use `device.bundle_id` exclusively when assigning a device to an export row:

- a device with `device.bundle_id = bundle.id` is included in that bundle;
- a borrowed-out device remains listed under its official source bundle;
- a borrowed-in device is not listed under the temporary receiving bundle;
- a device with a null `bundle_id` is not exported;
- assigned devices are included regardless of inventory/disposal status because device status and bundle assignment are independent domain properties.

The export query does not need to join the borrowing tables. A separate operational borrowing report can represent temporary possession if that is required later.

## Filter and ordering contract

The Export action receives the current Bundles list inputs:

- `query`, trimmed and limited to 120 characters;
- `deploymentFilter`: `all`, `deployed`, or `undeployed`.

Search must retain the literal, case-insensitive behavior of `bundle_workspace`, matching:

- bundle name;
- assigned user name or username;
- officially assigned device ID, brand, model, or serial number.

Export every matching bundle across all pages. Do not use `filtered`, `pageIds`, `next`, or another client-side loaded-page projection as the export source.

Order exported rows by normalized bundle name and use bundle ID as the stable tie-breaker. The UI has no bundle sort control, so the report can use this readable deterministic order without adding new list state.

## UI design

Add a feature-local `BundlesExportButton` to the compact filter row in `BundlesList`, beside the deployment filter.

- Use an outline button with the Download icon and `Export` label.
- Keep the existing Search/Create row unchanged so the narrow management-list column does not become crowded.
- Do not open a dialog: the format and scope have no additional user choices.
- Disable repeat activation while a request is pending.
- Change the label to `Exporting…` and expose the pending state with `aria-busy`.
- On success, download the response using its `Content-Disposition` filename and revoke the temporary object URL.
- On failure, show an accessible feature-local error notification and do not create an empty file.

The export component owns only its pending/error/download state and accepts `query` and `deploymentFilter` as inputs. It must not depend on `BundlesContext`, allowing `BundlesList` to remain the feature-state consumer and avoiding export state in the main provider.

## Backend boundary

Add `POST /api/bundles/export` as the only browser-facing export boundary.

The route must:

1. Resolve the actor from the verified session through the existing inventory manager boundary.
2. Reject non-manager access before creating a privileged database client.
3. Accept only `query` and `deploymentFilter`; reject unknown keys, invalid types, overlong queries, and unsupported filter values.
4. Call a dedicated bundle export RPC using the server-derived actor ID.
5. Reject more than 10,000 matching bundles with HTTP 413 instead of silently truncating.
6. Validate the returned JSON shape before serializing it.
7. Return UTF-8 CSV with private, no-store and `nosniff` headers.
8. Use `bundles-YYYY-MM-DD.csv`, with the date evaluated in `Asia/Manila`.
9. Return generic client-safe errors without exposing database or privileged-client details.

Use `POST` rather than query-string download parameters so validation follows the existing System Logs export pattern and search content is not copied into a download URL.

## Database read contract

Add a dedicated public RPC in the next available unique migration, expected to be `955_rpc_export_bundles.sql` after verifying the migration directory immediately before implementation.

Suggested signature:

```sql
public.export_bundles(
  p_actor text,
  p_query text default '',
  p_filter text default 'all',
  p_limit integer default 10001
) returns jsonb
```

The RPC should follow the existing bundle read trust boundary:

- `security definer` with an empty `search_path`;
- call `private.assert_user_manager(p_actor)` before reading;
- accept the actor only from the server route, never from browser input;
- revoke execution from `public`, `anon`, and `authenticated`;
- grant execution only to `service_role`;
- validate the filter, query length, and limit;
- use one statement snapshot so bundle names and relationship arrays are mutually consistent.

The RPC should paginate/limit bundles before expanding relationships so multiple users and devices cannot duplicate bundle rows or distort the 10,001-row safety check. Return only the fields required by serialization:

```ts
type BundleExportRecord = {
  id: string;
  name: string;
  users: Array<{ id: string; name: string }>;
  devices: Array<{ id: string; type: DeviceType }>;
};
```

The route/application contract must use runtime guards for the JSON response. Do not cast arbitrary RPC JSON directly into this type.

## CSV serialization

Add a pure Bundles serializer that maps validated records into the fixed columns.

CSV output must:

- start with a UTF-8 BOM for spreadsheet compatibility;
- use CRLF row separators;
- quote every cell and double embedded quotes;
- preserve commas, semicolons, and line breaks safely;
- neutralize values beginning with spreadsheet formula characters after optional leading whitespace (`=`, `+`, `-`, or `@`);
- always include the header, including when no bundles match.

System Logs already owns equivalent CSV cell safety logic. Move the generic cell/document helpers into `src/features/shared/utils/csv.ts`, update System Logs to consume the shared helper, and use it from Bundles. Keep bundle-specific column mapping inside the Bundles feature.

## Component and file changes

Expected additions:

- `supabase/migrations/955_rpc_export_bundles.sql` — bounded, manager-authorized bundle relationship export read.
- `src/app/api/bundles/export/route.ts` — validate filters, call the RPC, cap results, and return the download.
- `src/features/bundles/components/bundles-export-button.tsx` — direct-download trigger with pending and error feedback.
- `src/features/bundles/lib/export-contract.ts` — safe export-record types and runtime JSON guards.
- `src/features/bundles/lib/csv.ts` — fixed bundle column mapping and aggregation.
- `src/features/shared/utils/csv.ts` — reusable CSV escaping/document generation.

Expected updates:

- `src/features/bundles/components/bundles-list.tsx` — mount the Export button in the filter row with active inputs.
- `src/features/system-logs/lib/csv.ts` — consume the shared CSV helper without changing its output contract.
- `src/types/database.ts` — regenerate/update the RPC signature after applying the migration in the authorized development workflow.
- `src/features/bundles/README.md` — document filtered official-assignment CSV export.
- this plan — set status to Implemented after implementation and verification complete.

No Bundles provider, context, table, mutation RPC, audit trigger, or borrowing component should require behavior changes.

## Implementation sequence

1. Extract and verify the generic CSV cell/document helper; keep the System Logs CSV output unchanged.
2. Add the bundle export RPC with the existing bundle search/filter semantics and service-role-only boundary.
3. Update generated database types and add runtime validation for the returned JSON.
4. Implement the pure Bundles CSV mapping, including `Others` and official-assignment behavior.
5. Add the authenticated route with input validation, result cap, headers, and filename.
6. Add the direct-download Export button and mount it beside the deployment filter.
7. Update the Bundles README and mark this plan implemented after all checks pass.

## Verification

### CSV contract checks

- Exact header spelling and order.
- One row per bundle with no join-generated duplicates.
- Multiple users use `(id) name; (id) name` in stable ID order.
- Multiple same-type devices use semicolon-separated IDs in stable order.
- `PSU` maps to `Power Supply` and `CHAIR` maps to `Chairs`.
- All non-dedicated types appear in `Others` as readable type-and-ID entries.
- Empty bundles and partially populated bundles preserve all ten columns.
- Commas, quotes, line breaks, Unicode names, and formula-like values are safely encoded.
- Empty results produce a valid header-only CSV.

### Data and authorization checks

- Active IT and Executive actors can export.
- Anonymous, inactive, Agent, and Team Leader actors cannot export through the route or RPC.
- Browser callers cannot execute the privileged RPC directly or supply an actor ID.
- Search and deployment filters match the Bundles list semantics.
- More than 25 matches proves export independence from provider pagination.
- 10,000 rows succeed; 10,001 matches return an explicit size error.
- A borrowed-out device remains in its official source bundle.
- The same device is absent from its temporary receiving bundle.
- An unassigned borrowed device is absent because it has no official bundle.
- Assigned devices with disposal statuses remain included.
- A concurrent relationship change yields one internally consistent database statement snapshot.

### UI and regression checks

- Export uses the current query and deployment filter.
- The Export button remains usable in desktop management panels and mobile dialogs.
- Pending state prevents duplicate downloads.
- A server failure reports an accessible error without downloading a file.
- The downloaded filename and content type are correct.
- Existing bundle search, filters, pagination, selection, create/edit/delete flows, and drafts are unchanged.
- System Logs CSV output remains byte-for-byte equivalent apart from using the shared helper internally.
- Run focused ESLint, TypeScript, production build, migration replay in an authorized disposable database, and `git diff --check`.

## Acceptance criteria

- Managers can download a CSV containing all bundles matching the active search and deployment filter.
- The CSV has exactly the ten approved columns in the approved order.
- Each bundle appears once, with deterministic user and device aggregation.
- Official `device.bundle_id` assignments control device placement in the report.
- Borrowed-in devices are excluded from receiving bundles, and borrowed-out devices remain with their source bundles.
- Dedicated workstation device types map to their requested columns.
- Every other assigned device type appears in `Others`; none are silently discarded.
- Export is independent of the currently loaded page and is bounded at 10,000 bundle rows.
- Authorization is enforced in the route and RPC, with no client-supplied actor identity.
- CSV output is spreadsheet-safe, UTF-8 compatible, and does not expose unrequested fields.
