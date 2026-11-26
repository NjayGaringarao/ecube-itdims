# BP08: System Logs Integration

Status: Implemented and verified with SQL, contract, and browser checks. User acceptance is separate. BP07 remains complete and accepted.

Connect the existing System Logs workspace to persisted audit events. Follow the [backend roadmap](backend-implementation-plan.md), [database contract](BP00-database-contract.md), and [audit logging conventions](BP04-audit-logging-plan.md).

## Scope and access

- Active IT/Executive users can list, search, filter, sort, and inspect system logs. Enforce access at the page, server action, and database boundaries.
- Anonymous, inactive, TL, and Agent callers cannot read log records or metadata, including through direct table/RPC requests.
- Browsing, searching, and detail inspection remain read-only. CSV export is covered by the separately approved [interpretation and export extension](../feature-extension-implementation-plans/system-log-interpretation-and-export-plan.md); a successful export appends one summary event.
- Dashboard integration is a separate step covered by [BP09](BP09-dashboard-integration-plan.md). Borrowing and user-list pictures are also outside this plan.
- Keep feature-owned context, provider, hooks, and actions. No centralized record store, cross-feature provider, Realtime subscription, or polling service is introduced.

## Existing implementation

- `public.system_log` already contains generated UUID `id`, `title`, enum `type`, object `metadata`, and `created_at`.
- Existing manager SELECT policies cover the table. Indexes support `(created_at, id)` and `(type, created_at, id)` ordering. The append-only trigger rejects updates/deletions.
- Users, Devices, Bundles, and Deployment already generate transactional audit events. Confirmed Auth changes are recorded explicitly after Auth succeeds; Me picture changes appear in user profile events.
- The System Logs page already requires a manager, but its provider still uses inline examples and local filtering/sorting. Replace that source with authenticated backend reads.
- Preserve the current management layout, compact list, type/sort controls, detail fields, and metadata presentation.

## 1. Define read contracts

- Add feature-local query/page/detail contracts in `lib/contracts.ts`, keeping persisted event types and presentation helpers in their existing files.
- A list query contains a trimmed search string, activity category or `all`, `date-desc`/`date-asc` ordering, and an optional cursor. Limit search to 120 characters and validate all inputs again on the server/database boundary.
- A cursor contains the exact database `created_at` string and UUID `id`. Preserve timestamp precision; do not round-trip cursors through JavaScript `Date` or display formatting. Require both cursor fields together.
- Return a bounded page, the next cursor or null, and a structured error when reading fails. Use 25 displayed rows plus one lookahead row, following existing list conventions.
- Detail results distinguish an authorized record, not-found, and read/access failure. Invalid IDs do not become broad searches.
- Keep metadata as a JSON object with nested objects, arrays, scalars, and null. Adapt generated database types at the feature boundary instead of assuming the examples' metadata shape or silently replacing invalid data with `{}`.
- Continue using supported event values from `constant/system-logs.ts`, independent of loaded records. Verify that these values match the database enum. The later export extension adds its own event type.

## 2. Implement authorized, bounded reads

- Add one file per action: `actions/list-system-logs.ts` and `actions/get-system-log.ts`. Each derives the active actor from the verified session and checks IT/Executive access.
- Use the authenticated Supabase server client so database RLS remains effective. Do not use a service client or accept a browser-supplied actor ID for these reads.
- Add `public.list_system_logs` as a stable, security-invoker RPC, following the existing inventory read pattern. Check the existing management predicate inside the RPC, restrict EXECUTE to authenticated callers, and retain manager-only table RLS.
- The RPC accepts search, an optional enum type, sort direction, paired timestamp/UUID cursor fields, and a bounded limit. Reject invalid sort/limit/cursor combinations; use typed parameters and fixed query branches rather than client-controlled SQL.
- Read detail by UUID independently of the loaded page through RLS-protected SELECT. Return only `id`, `title`, `type`, `metadata`, and `created_at`.

### Search and ordering

- Search the full eligible dataset, not the loaded page. Match literal, case-insensitive substrings across ID, stored title, raw/formatted type, and serialized metadata.
- Treat `%`, `_`, quotes, and filter syntax as literal input. Avoid interpolating search text into PostgREST filter expressions or dynamic SQL; use parameterized literal substring matching as in the existing Devices RPC.
- User/device searches match identifiers and names actually present in event metadata. Do not promise current-name lookup for records that never captured a name. Make the search placeholder accurately describe this behavior.
- Newest-first order is `(created_at DESC, id DESC)` with a strict tuple `<` cursor predicate. Oldest-first reverses both ordering and comparison. UUID breaks timestamp ties deterministically.
- Apply search and type predicates before pagination. Reset the cursor and loaded page whenever search, type, or order changes.
- Preserve stored titles, timestamps, and metadata. Do not join current user/device records to rewrite historical events or require an affected record to still exist.
- Pagination is a live read, not a transaction-wide snapshot. Newly committed events are reconciled by reloading the first page; de-duplicate appended rows by ID without promising that concurrent/backdated inserts are frozen out.

## 3. Connect the feature provider

- Remove the provider's inline examples and obsolete preview comment. Keep `SystemLogsManagement` as composition; children consume the existing feature hook without workspace prop threading.
- The provider owns loaded records, search/type/order, cursor, list loading, selected ID/detail, detail loading, and notifications. Adapt or remove `filteredSystemLogs`; do not keep a second client filter that searches only loaded records.
- Debounce search using the established list behavior. Invalidate in-flight reads immediately when the query identity changes, then discard late responses using separate list/detail request identities.
- Prevent duplicate Load more requests. Append only to the query that requested the page. A failed next page preserves its cursor and existing matching rows rather than announcing the end of the list.
- Load once on entry and refresh the first page when the window regains focus. Preserve filters and the selected event across refreshes and responsive layout changes; selection is independent of list-page membership. Do not accumulate duplicate focus listeners or refresh while an obsolete request is still authoritative.
- Selecting an event opens its detail surface and performs an independent authorized read. Closing or changing selection invalidates the prior detail request. Handle not-found without retaining another event's details.
- On access denial, clear protected list/detail data and follow the existing authentication/access flow. A failed read must not display fixture data or another account's cached records.

## 4. Preserve UI standards and handle results

- Keep `ManagementContainer`, `ListItemSmall`, xs `Select` controls, compact `gap-0.5` list spacing, and the responsive read-only detail grid.
- List title remains the stored log title; subtitle remains the Asia/Manila date; event type remains in annotations with its words stacked vertically.
- Detail Summary uses `title`. Display the entire metadata object in one escaped, formatted JSON code block; never render metadata as executable HTML or split it into an assumed event-specific layout.
- Keep loading distinct from a successfully empty result. Show a loading indicator/status in the relevant list or detail surface, and avoid flashing No results before the request completes.
- Report read errors through the existing shared Toast. Preserve eligible data where possible and keep the failure visible as a failure, not an empty list. Do not add permanent Refresh or dedicated Retry buttons, inline technical error blocks, or another toast library.
- Entry, focus, and search/filter changes can issue a new read; failed Load more leaves that existing action usable. Do not create automatic retry loops or repeat the same failure toast on every render.
- Keep Clear filters and add bounded Load more behavior. Replace the current `Showing X of Y` footer with an honest loaded-record count; no loaded-page length should be presented as a database total. Exact aggregate counts are outside this step.
- Use arrow syntax for functions in modified/new JavaScript and TypeScript files. Read the installed Next.js guides before implementing actions or changing page composition.

## 5. Verify the existing audit boundary

The viewer consumes recorded events; it does not become a second event producer. Check these mappings against the current mutation paths:

| Source | Expected events and behavior |
| --- | --- |
| Users and Me profile | `USER_CREATED` / meaningful `USER_UPDATED`; ACTIVE-to-INACTIVE also emits `USER_DISABLED`. Picture reference changes use the user event; no separate file event is introduced. |
| Auth credentials | `USER_UPDATED` with `stage: credentials` after confirmed Auth success. Retain operation deduplication and audit-only recovery. |
| Devices | `DEVICE_CREATED`, meaningful `DEVICE_UPDATED`, `DEVICE_DELETED`; status transitions additionally emit `DEVICE_STATUS_CHANGED`. Assignment changes remain covered. |
| Bundles and memberships | One meaningful bundle event per affected bundle/transaction, including users/devices and deletion. Related Device events remain separate, legitimate records. |
| Deployment | Creation, meaningful edits/moves/swaps, and removal emit the corresponding deployment events. Related Bundle events retain their established behavior. |
| Bootstrap and manual SQL | Existing event types with explicit system source and null human actor where appropriate; no fabricated user attribution. |

- Preserve event-specific metadata, including `actor_id`, affected IDs, `source`, `stage`, and internal operation correlation where present. These remain recorded metadata, not new public domain columns.
- A null actor is valid for system events. Do not infer an actor from the signed-in viewer or display current entity data as a historical snapshot.
- No-op public changes emit no new event, and failed transactions leave no success event. Keep audit insertion transactional; retain explicit logging only for confirmed external Auth operations.
- Separate events sharing a title or operation ID must remain separate in the viewer. Do not merge profile/credential stages or suppress the additional status-transition events.
- Reading, searching, or opening a log creates no audit event. A successful CSV export is recorded once by its authorized server boundary. Add no frontend listeners that manufacture events and no duplicate inserts in mutation actions/RPCs.
- Verify that event producers exclude passwords, hashes, signed URLs, tokens, recovery receipts, and uploaded contents. Fix any confirmed producer gap at its owning trigger/helper; do not rewrite historical rows or redesign unrelated auditing during viewer integration.

## 6. Migrations, types, and documentation

- Inspect migration history before assigning a version. With the current sequence ending at 932, reserve `933_rpc_list_system_logs.sql` if still unused. Give the RPC a purpose comment, safe search path, and permissions in its own definition file.
- Reuse the existing table, enum, metadata constraint, append-only protection, manager policies, and chronological indexes. Do not add a second logging entity, event seed data, or duplicate access helpers.
- Existing indexes support chronological reads in either direction. Literal metadata search may still scan eligible history; do not claim substring search is index-backed or add speculative search infrastructure. Inspect realistic query plans before adding a justified index in `4xx`.
- Any necessary access changes belong in `6xx`, trigger changes in `7xx`, and internal helpers in `8xx`. Keep each change with its responsibility and preserve existing writes and credential recovery.
- Follow the project's initial-schema versus shared-deployment rules. New RPCs can use new versions; do not reset a populated database, rewrite shared history, or apply remote migrations without authorization.
- Regenerate the complete `src/types/database.ts` from the matching database schema after SQL changes; do not hand-maintain its generated RPC definitions or decompose the generated file as part of BP08.
- Update the System Logs README, project README, Supabase setup instructions, and roadmap to describe persisted reads and the actual refresh behavior. Keep the feature README concise and stable. Dashboard work remains linked to the separate UI backlog.

## Verification

- IT/Executive can read actual events after reload and inspect a selected event outside the currently loaded page. Anonymous/TL/Agent/inactive callers are denied at the page, action, RPC, and direct table boundaries, with no metadata disclosure.
- Search matches stored IDs, titles, type labels, and nested metadata beyond the first page. Special characters remain literal; unsupported enums, long search strings, malformed IDs/cursors, and excessive limits fail safely.
- Both orders paginate correctly with identical timestamps, exact cursor precision, empty results, and the final page. Late requests cannot overwrite newer filters or append to a different query; newly committed events appear after first-page refresh.
- Failed list/detail/page reads show the established Toast, preserve eligible state, and can be retried through the planned interactions. Selection survives resizing and closes safely when unavailable or access changes.
- Titles, annotations, Asia/Manila dates, and one-block metadata match stored events. System/null actors and events referencing deleted entities remain readable without fabricated details.
- Verify the audit matrix with temporary Users/Devices/Bundles/Deployment/Me operations, including no-ops, legitimate multi-event changes, rollback on audit failure, and credential-audit recovery without another credential write. List, search, and detail reads write nothing; successful exports append one summary event.
- Verify denied direct INSERT/UPDATE/DELETE for application clients and retained append-only protection for existing events. Do not alter logs to make a verification pass.
- Use rollback-only SQL under `supabase/tests/` and targeted browser checks with isolated local fixtures. Any retained JavaScript/browser tests belong under `tests/`, not operational `scripts/`; do not restore unrelated deleted suites or document commands for files absent from the repository.
- Run TypeScript, ESLint, and a production build. Preserve active development sessions, real configuration, existing records, and staging; use a separate build directory or disposable database where appropriate. Do not reset the application database for verification.

## Completion criteria

System Logs reads persisted events through verified manager access; search/filter/order/pagination operate on the backend; independent details and loading/error/empty states follow existing UI standards; history remains intact and read-only; audit coverage and secret exclusion are verified; and documentation reflects the implemented behavior. Dashboard integration belongs to [BP09](BP09-dashboard-integration-plan.md); the remaining UI backlog items stay outside this step.

## Implementation and verification

- Added separate list/detail actions with verified manager access and authenticated RLS reads. Migration 933 adds the security-invoker list RPC with literal search, bounded limits, and exact timestamp/UUID cursors for both orders. Existing log writers, policies, indexes, and append-only protection remain in use.
- Replaced inline examples with persisted provider state. Feature-local list/detail hooks invalidate obsolete requests, preserve selection independently of loaded pages, and refresh on focus. Errors use the shared Toast; failed pagination retains its cursor. Counts describe loaded rows.
- Applied only migration 933 to the verified local stack, advancing history from 932 without a reset. Regenerated the complete database types from that schema. No remote migrations were applied.
- `supabase/tests/system-logs.sql` passed rollback-only access, literal search, pagination/tie/precision, append-only, no-op, transactional audit, credential deduplication, and cross-feature event coverage checks. It retains no fixture records or logs.
- `tests/integration/system-logs.test.mjs` passed query/cursor validation and metadata adaptation checks. The local browser regression passed persisted paging/search/type/order, failed read/page recovery, obsolete-response handling, independent details, responsive selection, escaped metadata, focus refresh, both management roles, and denied anonymous/TL/Agent/inactive page/action access.
- Browser fixtures were provisioned through trusted local APIs and cleaned up afterward; their append-only audit events remain. No existing application profiles, devices, or historical logs were rewritten. Verification commands and prerequisites are documented in the [Supabase guide](../supabase/README.md#system-logs-integration).
- TypeScript, the production build, and ESLint completed successfully. ESLint retains six pre-existing warnings outside System Logs. The production build used the separate ignored build directory to preserve the active development server.
