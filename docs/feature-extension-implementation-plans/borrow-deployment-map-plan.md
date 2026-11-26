# Borrow Deployment Maps Plan

Status — Implemented. Migration 973 is added; apply it through the authorized database workflow before deployment.

Show read-only deployment maps for active borrow groups in the Borrows workspace so managers can locate the bundles involved in each borrow.

## Goals

- Show the deployed origin and receiving bundles for each active borrow.
- Reuse the existing room-map preview and shared deployment renderer.
- Highlight multiple cells in a read-only map, with distinct visual and textual cues for origin and receiving bundles.
- Keep borrow maps manager-authorized and derive their contents from persisted inventory state.
- Preserve existing dashboard and bundle map behavior.

## Non-goals

- Do not add maps to the Dashboard or change its membership-scoped read model.
- Do not change borrow creation, returns, audit behavior, or device ownership semantics.
- Do not make maps editable or add deployment controls to the Borrows workspace.
- Do not introduce centralized frontend map state.
- Do not assume unallocated inventory has a deployment or origin cell.

## Display behavior

- Render the map or maps within each active borrow group in the existing searchable list.
- If both bundles are deployed in the same room, render one room map and ring both cells.
- If they are deployed in different rooms, render one map per room, highlighting the relevant bundle on each.
- If a bundle is undeployed, show its name and existing borrow context without inventing a map location.
- For an unallocated origin, show the existing “Unallocated Inventory” label and highlight only the receiving bundle if it is deployed.
- Use distinct origin and receiving colors and expose each target's label and coordinates to assistive technology.
- Keep the maps read-only, responsive, and consistent with `RoomMapPreview` behavior on narrow screens.

## Shared map API

- Add an optional `focusCells` view prop, typed as a readonly list of `{ cell: Cell; color?: string; label?: string }` entries. Use the existing `Cell` type rather than passing deployment records or relying on placement IDs. The optional label supplies accessible context for each marker.
- Pass the prop through `RoomMapPreview` to `DeploymentMap` and `DeploymentCanvas`.
- Render a colored ring for every matching cell. A missing color uses the existing highlight color.
- Deprecate `highlight` while preserving it as a compatibility fallback for existing Dashboard and Bundles callers.
- When `focusCells` is present, fit the initial viewport to the padded bounding box of all focused cells. A single focused cell remains centered; multiple cells stay visible together, zooming out as needed.
- If there are no `focusCells`, preserve the deprecated `highlight` centering behavior; without either, fit the full room.
- Describe each labelled focus target (origin or receiving) and its coordinates accessibly. Keep the existing map description when there are no `focusCells`.
- Do not add `focusCells` behavior to control mode.

## Borrow map data and authorization

- Extend the manager-facing active-borrow read model with stable source and receiving bundle IDs while preserving the existing display names and `null` source for unallocated inventory.
- Validate the read result at the server-action boundary rather than treating arbitrary RPC JSON as `ActiveBorrow[]`.
- Resolve deployment locations and room occupancy through a manager-authorized server read. Return only the room data, placements, and focus coordinates required to render the maps.
- Batch map resolution for the active borrow groups rather than issuing a separate inventory read for each bundle. Reuse the existing inventory manager boundary and `roomMapPlacements` projection where applicable.
- Group the origin and receiving targets by room. Return one map model for a shared room and separate models for different rooms; omit targets without a deployment.
- Do not use the Dashboard RPC for manager maps. Its membership-scoped contract intentionally returns only a linked bundle's room and does not expose counterpart bundle IDs.
- Keep map loading and errors scoped to the affected borrow map/group. An unavailable map must not hide the borrow or its return controls.
- Follow the migration lifecycle: update the original migration only if it is not deployed to shared environments; otherwise add a new migration that replaces the RPC definition.

## Ownership and UI composition

- Keep the active-borrow list, map read state, and refresh lifecycle owned by the Borrows feature.
- Render `RoomMapPreview` directly in the borrow list item; do not add map-specific state to the shared Deployment provider.
- Reuse `RoomMapPreview` for view rendering and mobile expansion. Keep the map data passed as props and avoid threading borrow context into shared map components.
- Retain the current loading, error, and retry conventions used by the Borrows workspace.

## Expected changes

- `src/features/deployment/components/deployment-map.tsx` — optional multi-cell focus in view mode, without changing control mode.
- `src/features/deployment/components/deployment-canvas.tsx` — draw per-cell focus rings.
- `src/features/deployment/components/room-map-preview.tsx` — forward focus cells through the reusable preview.
- `src/features/borrows/lib/types.ts` and the active-borrow action/contract — include validated bundle identifiers and map models.
- `src/features/borrows/components/borrow-list-item.tsx` and related components — render the room map(s) and scoped map errors.
- `src/features/borrows/actions/` — batch-load manager-authorized room maps for active borrow pairs.
- `supabase/migrations/` — replace or amend the active-borrow projection to include bundle IDs, using the next unique migration version if the existing definition is deployed.
- `src/features/borrows/README.md` — document the completed map behavior after implementation.

## Implementation sequence

1. Define the borrow-map DTO: room identity, placements, and focus targets labelled as origin or receiving.
2. Extend the active-borrow projection with source and receiving bundle IDs; add runtime validation for its returned JSON.
3. Implement a manager-authorized batched map read that groups deployed targets by room and omits undeployed targets.
4. Add `focusCells` to the read-only map path, render multiple colored rings, and fit the initial viewport to all focus cells.
5. Add accessible target labels and direct room previews to each active borrow group, with scoped loading and failure states.
6. Update the Borrows feature guide and this plan's status after implementation.

## Verification

### Map rendering and regression

- A view map renders multiple focus rings at their matching coordinates with the requested colors.
- A focus cell without a color uses the documented default.
- A map with one focus cell centers it; multiple focus cells remain visible within the initial viewport.
- The deprecated `highlight` continues to work for existing Dashboard and Bundles callers when `focusCells` is absent.
- Map focus descriptions identify origin/receiving targets and coordinates without relying on color alone.
- Control mode retains its current selection, movement, room switching, and refresh behavior; focus rings do not enable editing.
- Mobile map expansion and desktop preview remain usable.

### Borrow data and room cases

- A same-room borrow renders one map with both cells marked.
- A different-room borrow renders each deployed target in its own room map.
- An unallocated origin renders no origin cell and still marks a deployed receiver.
- Undeployed bundles do not produce fabricated coordinates or prevent the other target's map from rendering.
- The batch loader handles multiple active borrow groups without a per-bundle/per-borrow read loop.
- A failed map load is visible and retryable without hiding active borrow details or return actions.
- Returning a device and refreshing updates the active-borrow maps consistently with the active list.

### Access and data boundaries

- Only active IT/Executive managers can load borrow maps through the server boundary.
- The read model includes only the bundle IDs, room map occupancy, labels, and focus data needed by the UI.
- Borrow maps use the manager-authorized inventory path; Dashboard membership restrictions and response shapes remain unchanged.
- Missing, undeployed, and unallocated bundle cases do not leak unrelated inventory through client responses.

### Checks

- Run focused tests for the map-focus projection and borrow room grouping.
- Run focused ESLint and TypeScript checks for changed files, then the production build if the change affects the shared renderer.
- Apply/replay the migration in an authorized disposable database and verify the active-borrow RPC contract.
- Run focused browser checks for same-room, different-room, unallocated-origin, and map-load-failure cases.
- Run `git diff --check`.

## Acceptance criteria

- Managers can locate deployed origin and receiving bundles from each active borrow group.
- Same-room pairs share a map with both targets visibly and accessibly identified.
- Different-room pairs show maps for both deployed targets.
- Unallocated or undeployed endpoints do not create false map highlights.
- Shared map behavior remains reusable and existing Dashboard/Bundles maps are unchanged.
- Map loading or failure does not block borrow search or device returns.
- Authorization remains enforced server-side, with no change to Dashboard's membership boundary.

## Implementation verification

- Focused room-grouping tests cover same-room pairs, different rooms, an unallocated origin, and undeployed targets; focus-bounds tests cover empty, single-cell, and multi-cell framing.
- `npm test`, focused ESLint, `npx tsc --noEmit`, and `npm run build` passed.
- Migration 973 was not applied or replayed against a database in this implementation session. Browser checks against persisted borrow fixtures were also not run; verify these through the authorized local database and browser workflow before release.
