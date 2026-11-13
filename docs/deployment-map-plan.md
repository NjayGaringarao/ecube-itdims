# Interactive Deployment Map Plan

## Scope

Build `/deployment` as an interactive, room-specific grid map, not a management list. Use React Konva for rendering and gestures, and the existing UI components for controls and dialogs.

This phase remains a frontend preview. Keep records and preview state feature-local. Cross-feature synchronization and persistence are deferred to a separate architecture decision. Backend persistence, authentication, and automatic system-log recording remain outside this phase.

## Agreed Data Rules

- Each occupied cell contains exactly one bundle.
- A bundle has at most one deployment, referenced by nullable `deployment_id`.
- A deployment records its room, name, integer X/Y coordinates, and `WORKSTATION` or `NETWORK` type.
- Empty grid cells are generated at render time; they are not stored.
- Confirming placement on an empty cell creates a deployment and links the selected bundle.
- Removing a bundle from the map clears its `deployment_id` and deletes the deployment record. The bundle, devices, and user assignments remain intact.
- A user can belong to multiple bundles through `USER_BUNDLE` records. A device belongs to at most one bundle.

Relocation moves the source deployment to the destination room coordinate. Dropping onto an occupied cell exchanges the two bundles' deployment links. Both operations preserve unaffected coordinates and existing user/device assignments.

Future persistence must enforce unique `BUNDLE.deployment_id`, unique deployment `(room_id, coordinate_x, coordinate_y)`, and unique assignment `(user_id, bundle_id)` pairs. Placement, removal, and swapping must be atomic.

## Grid and Viewport

- Each seeded room has its own map and viewport state.
- Coordinates are stable signed integers; shrinking or expanding bounds never renumbers them.
- Calculate finite bounds from occupied cells, with exactly three empty cells beyond each outer edge.
- For an empty room, start with a 7-by-7 grid centered on `(0, 0)`.
- Render visible cells only; do not instantiate every cell in a large bounding rectangle.
- Keep pan and zoom separate from deployment coordinates.
- Recalculate bounds after committed placement, movement, swapping, or removal. Preserve the viewport rather than automatically recentering it.
- Provide configurable zoom limits, zoom buttons, coordinate labels, and a Fit map action.

## Interactions

| Action | Desktop | Mobile |
| --- | --- | --- |
| Select cell | Click | Tap |
| Pan | Drag canvas | Two-finger drag |
| Zoom | Ctrl + mouse wheel | Two-finger pinch |
| Relocate or swap | Long press occupied cell, then drag | Long press occupied cell, then drag |

Zoom around the pointer or touch midpoint. Use configurable long-press and movement thresholds to distinguish selection, canvas panning, and bundle dragging. Multi-touch cancels pending cell selection and bundle dragging. Highlight the destination cell; invalid or cancelled drops leave records unchanged.

### Add Deployment

Selecting an empty cell opens an `AppDialog` containing:

- Target room and coordinates.
- Deployment name and type.
- A searchable selection of undeployed bundles and their details.
- Confirm and cancel actions.

Revalidate availability and occupancy when confirming. Cancelling creates no records.

### Edit Deployment

Selecting an occupied cell opens an `AppDialog` containing:

- Deployment and bundle details.
- Editable bundle user assignments and devices, using the shared pickers.
- Save, remove from map, and cancel actions.

Keep drafts separate from saved records. Preserve them across responsive presentation changes. Removing a bundle requires confirmation and follows the deletion rules above.

## Architecture

```text
features/deployment/
  components/   Map, toolbar, cells, placement/edit dialogs
  context/      Deployment provider, context, and feature hook
  hooks/        Viewport and gesture handling
  lib/          Types, grid geometry, placement and validation rules
  constant/     Deployment types, grid and gesture configuration
  README.md
```

Keep inline map fixtures and committed preview records inside the Deployment feature. Users, Devices, and Bundles retain their own providers and records. Do not introduce an application-scoped store or reusable fixture modules.

Mount Deployment preview state only around its route. Map cells and dialogs derive from the same feature-local records. Shared user/device pickers remain independent of deployment context. Future cross-feature access should use an explicitly chosen interface rather than an imposed state store.

Keep high-frequency pointer tracking and canvas previews separate from committed domain state. Pure geometry and relationship helpers must not depend on Konva nodes.

## Implementation Sequence

1. **Feature-local preview records:** keep map fixtures and mutations inside Deployment without modifying existing workspace ownership. Preserve enum constants, assignment timestamps, and bundle modification timestamps.
2. **Grid foundation:** add room selection, bounds calculation, visible-cell rendering, viewport controls, and coordinate conversion.
3. **Placement and editing:** build dialogs and atomic preview actions for placement, assignment editing, and removal.
4. **Gestures:** add pan, pointer-centered zoom, pinch handling, long-press dragging, relocation, swapping, and cancellation.
5. **Verification and documentation:** test domain and geometry rules, exercise desktop/touch interactions, and update feature/root documentation.

## Acceptance Checks

- Deploying a bundle updates the map and its dialogs without modifying records owned by other workspaces.
- Undeployed choices exclude bundles already placed in any room.
- No two bundles occupy the same room coordinate or deployment.
- Relocation and swapping preserve bundle contents and unaffected coordinates.
- Removing a bundle deletes its deployment, releases it for redeployment, and preserves inventory and user records.
- Grid bounds always retain the three-cell margin; an emptied room returns to the initial grid.
- Selection, long press, panning, and multi-touch do not trigger conflicting actions.
- Invalid drops, pointer cancellation, and cancelled dialogs leave saved records unchanged.
- Unsaved edits survive resizing; switching rooms cancels active gestures and resets selection/drafts.
- Filters retain all defined enum options, including types without records.
- TypeScript, ESLint, geometry/relationship tests, and desktop/touch interaction checks pass.

## Initial Defaults to Tune

Cell dimensions, zoom limits, long-press duration, drag threshold, visual labels, and deployment name defaults will be configured centrally and adjusted during interaction testing. They must not alter domain coordinates or relationship rules.
