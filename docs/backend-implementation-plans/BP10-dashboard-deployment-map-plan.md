# BP10 Dashboard Deployment Map

Status — Implemented. The room-map RPC is defined in migration 936.

## Dashboard behavior

- Show a read-only room map on each deployed bundle card in My Bundles for IT, Executive, TL, and Agent accounts. Undeployed bundles retain their existing status.
- Open the map at 100% zoom, centered on the outlined deployment. Fit map uses the same grid bounds as `/deployment`, including all placements in the room and the existing grid padding. The current schema has no physical room dimensions.
- Draw every deployment in the room as an occupied cell with its deployment type. Outline the placement for the bundle whose card contains the map. If two cards show the same room, each outlines its own bundle.
- Show the same workspace, bundle, and member display names on occupied cells in both map modes.
- Keep pan, zoom, and Fit map available. Provide the room and highlighted placement coordinates in accessible text, and give each card map a responsive height.

## Shared map

- Add a required `mode` prop to the existing `DeploymentMap` with values `control` and `view`. Reuse the Konva canvas, geometry, viewport, and navigation gestures.
- Pass a narrow map model into the component. The deployment workspace adapts its existing provider data and supplies editing callbacks in `control`. My Bundles supplies the room snapshot and highlighted cell in `view`. The shared renderer should require neither feature provider.
- Preserve the room selector and editing behavior in `control`. In `view`, fix the map to the card's room, omit empty-cell add indicators, and disable gesture and keyboard paths for opening an editor, moving, or swapping placements.
- Keep map request state inside Dashboard. Start reads for rendered deployed cards and show loading or failure on the affected map. Refresh on the existing Dashboard focus flow. Ignore stale responses after account changes or card removal, and reconcile placement changes before showing a refreshed highlight.

## Backend and access

- Define the public RPC and its execution permissions in migration 936. Call it through an authenticated Supabase client from a Dashboard server action.
- Accept only a bundle ID. Resolve the active actor using `private.actor_id()` and require a matching `user_bundle` row for every role. Derive the room from that bundle's current deployment inside the query. Reject unauthenticated and inactive sessions. Return a generic unavailable result for missing or unlinked bundles so callers cannot distinguish them. A linked bundle with no deployment has no map.
- Use a narrowly scoped `SECURITY DEFINER` function with an empty search path, qualified references, and execution granted only to authenticated callers. Read membership, the selected placement, and the room occupancy in one snapshot. Keep existing table RLS, manager write RPCs, and management-route access intact.
- Return room ID and name, the selected placement identity for the outline, and the complete room occupancy as coordinates, deployment types, workspace and bundle names, and linked member display names. An occupied cell's coordinates are already unique within its room and can identify it for rendering. Omit unrelated room data, surrounding record IDs, devices, and account details. Validate the projection at the action boundary and bind the response to the verified Auth identity before displaying it.
- Regenerate database types after applying the migration through the authorized local workflow. Update the Dashboard feature README and database contract with the approved room visibility rule.

## Verification

- Use rollback-only SQL fixtures to check all four roles with linked bundles, including shared bundles. Verify complete occupancy in the derived room, excluded placements from other rooms, and the exact projected fields.
- Verify rejection of anonymous and inactive sessions, unavailable results for unlinked or unknown bundles, and no map for undeployed bundles. Check that membership removal and deployment moves take effect on the next read, and that direct nonmanager table access and placement writes remain denied.
- Verify that two cards in one room outline different placements, Fit map includes the farthest placement, and keyboard and pointer gestures in `view` cannot edit. Check loading, failed reads, account switches, and mobile sizing. Confirm that `/deployment` still supports its existing room switching, editing, and drag behavior.
- Run focused ESLint, TypeScript, database checks, and browser checks before marking the plan implemented.


## Implementation verification

Rollback-only Dashboard SQL passed against the migrated local stack. Focused ESLint and TypeScript checks passed. Chrome verified the Agent dashboard at a mobile viewport and the IT dashboard at a desktop viewport. Both showed room occupancy, workspace and bundle labels, member names, and separate outlines for the two bundle cards, and the IT deployment workspace still opened its editor. A simulated room-map request failure recovered on the next window focus. Temporary browser fixtures were removed through the normal database and Auth paths.
