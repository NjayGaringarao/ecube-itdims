# BP09: Dashboard Integration

Status: Implemented and verified with SQL, contract, and browser checks. User acceptance is separate.

Complete the Dashboard part of the [backend roadmap](backend-implementation-plan.md). Preserve feature-owned state and the [database contract](BP00-database-contract.md).

## Confirmed scope

- IT/Executive receive `admin-dashboard`: real Available Devices counts and a searchable, paginated device dialog.
- TL/Agent receive `user-dashboard`: read-only bundles linked to their current account, including the bundles' devices and deployment locations. This scope was explicitly confirmed by the user.
- Resolve the active actor on the server and conditionally mount the corresponding component/provider. Do not mount administrative inventory UI or fetch inventory counts for TL/Agent.
- Keep the two workspaces inside Dashboard, with independent role-specific contexts. Do not centralize other features' records or import their providers/actions.
- Borrowing, user-list pictures, inventory writes, and new dashboard editing workflows remain outside scope.

## Reads and access

1. `get-available-device-counts.ts` verifies an active manager and calls `available_device_counts` through the authenticated client. Counts include every supported device type, including zero values. Count only `bundle_id IS NULL AND status = INVENTORY`.
2. `list-available-devices.ts` owns the Dashboard read adapter and reuses the existing database `list_devices` RPC with type, inventory status, and available assignment fixed by the server. Search and asset-ID pagination operate on the database, not a loaded-page filter.
3. `list-my-bundles.ts` verifies an active TL/Agent and calls `list_my_bundles`. The RPC derives the public user from the session's Auth identity; it accepts no user/actor target. Scope the relationship query through `USER_BUNDLE.user_id`.
4. Return explicit personal-bundle/device/deployment projections. Do not expose other bundle members, Auth records, unrelated inventory, or management workspaces. Include empty/undeployed bundles and current device condition/status, even when an assigned device is marked for disposal.
5. Paginate devices by asset ID and personal bundles by bundle UUID, using 25 visible rows plus one lookahead row. Bundle devices are returned completely within each authorized bundle projection, rather than silently truncated by a separate table-read limit.

The counts RPC is security-invoker and retains manager RLS. The personal RPC requires a narrow security-definer projection because TL/Agent still have no direct management-table read policies. Grant authenticated execution, deny anonymous execution, use an empty search path, and recheck active identity inside SQL. Service credentials are not used for Dashboard reads.

## Provider and UI behavior

- Rename the existing workspace to `admin-dashboard.tsx`; mount `user-dashboard.tsx` for TL/Agent. Share existing Card, FieldView, AppDialog, compact list items, and device-rendering utilities.
- Remove inline Dashboard device fixtures. Keep saved reads, selected type, search, pagination, loading/error states, and notifications inside the corresponding Dashboard provider/hooks.
- Keep the administrative responsive card grid, floating-medium dialog, search, compact list spacing, and loaded-record count. Do not derive totals from loaded pages or show failed counts as zero.
- The personal view shows bundle names/IDs, devices, deployment/room/type/coordinates, and explicit empty/undeployed states. Keep field grids aligned with the device-list grids. Provide no add/remove/edit/delete/borrow controls or links to denied management pages.
- Fetch on entry and window focus. Preserve modal selection/search while refreshing, reset pages when query/type changes, ignore obsolete requests, prevent duplicate Load more requests, and de-duplicate appended IDs.
- Keep errors in the shared Toast. Failed pages preserve their cursor and can be loaded again; failure is distinct from an empty result. Do not introduce permanent Refresh/Retry buttons, polling, or Realtime.
- Bind cached results to the current Auth identity. Discard a successful response for another signed-in identity. Clear protected data and refresh the route when identity, role, or active access changes.
- Counts and lists share an availability rule, not a frozen cross-request snapshot. Reconcile concurrent assignments/status changes on a subsequent read.

## Database and documentation

- `934_rpc_available_device_counts.sql`: one manager-only count RPC.
- `935_rpc_list_my_bundles.sql`: one session-scoped personal-bundle RPC.
- Preserve table schemas, RLS policies, write grants, and existing audit producers. Dashboard reads generate no events.
- Apply only the new migrations to the verified local stack; do not reset data, rewrite applied/shared history, or apply remote migrations without authorization. Regenerate the complete database types afterward.
- Update the feature README, database/access documentation, project README, and roadmap. Remove the completed role-specific Dashboard item from the UI backlog; keep unrelated backlog items deferred.

## Verification and completion

- Verify exact manager counts, all type options including PSU, disposal/assignment exclusion, literal searches, paging, and zero values.
- Verify TL/Agent own/shared bundle membership, complete assigned devices, deployment details, empty/undeployed bundles, and loss of membership on the next read.
- Deny anonymous/inactive/missing-profile reads. Reject forged ownership/filter fields; retain denial of raw management-table reads and all management writes for TL/Agent.
- Check both role branches, responsive presentation, modal search/focus restoration, page failure/retry, reload/focus refresh, and role/session changes using temporary local fixtures.
- Run rollback-only SQL in `supabase/tests/dashboard.sql`, focused contracts/browser checks under `tests/`, TypeScript, ESLint, and a production build. Keep operational scripts separate. Clean temporary accounts/domain records; their append-only audit events remain.

Complete when both role-specific dashboards use persisted, correctly scoped reads, existing UI conventions are preserved, authorization holds outside the UI, and the documented checks pass.

## Implementation and verification

The administrative provider now owns persisted counts and device pages, while the user provider owns personal bundle pages. Their components are conditionally mounted by the protected server page. Requests are keyed by Auth identity and query; the shared feature-local page hook coordinates cancellation, pagination, and failure state without creating a cross-feature store.

Migrations 934–935 were applied only to the verified local stack, advancing from 933 without a reset. The complete database types were regenerated from the resulting schema. Existing table policies, management writes, and audit producers were preserved.

Rollback-only SQL verified counts, all device types, availability exclusions, literal searches, bounded/cursor reads, personal/shared membership, device/deployment projections, empty/undeployed cases, membership removal, and anonymous/inactive/nonmanager denial. Contract tests verified forged-field rejection and safe projections. The browser check verified both administrative roles, TL/Agent views, modal search/paging, focus restoration, personal pagination failure/retry, responsive/reload behavior, membership/availability refresh, and denied direct action/table access. Temporary fixtures were removed; their append-only audit events remain.

TypeScript and the production build passed. ESLint passed with six pre-existing warnings outside Dashboard and no new warnings. The build used the separate ignored output directory to preserve the active development session.
