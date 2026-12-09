# Deployment

## Feature Description

Provides a room-specific grid map for placing equipment bundles, inspecting their contents, and managing their locations.

## Capabilities

- Select empty cells to deploy available bundles.
- Edit placed bundle details, users, and devices in dialogs.
- Open assigned user and device records from the edit dialog.
- Relocate or swap bundles using long-press dragging.
- Navigate maps through pan, pointer-centered zoom, pinch gestures, and keyboard cell selection.
- Mark one or more cells with labeled, colored focus rings in read-only maps and frame them together initially.
- Require a reason for placement, edit, move, swap, and removal actions; record it in System Logs.

## Decomposition Rules

- Name modal files `modal-<action>-<entity>.tsx` and components `Modal<Action><Entity>`. Use `create` for creation actions, with visibility named `isModalCreate<Entity>Visible`.
- Workspace composes the map and deployment dialogs.
- The provider owns loaded records, room selection, dialog drafts, picker state, and calls to authorized transaction actions.
- The map owns its Konva canvas rendering. Geometry and domain rules stay independent of canvas nodes, and gesture tracking remains separate from saved coordinates.
- Shared pickers accept data and callbacks rather than deployment context.

## Data Flow

Interaction -> draft or gesture preview -> authorized server action -> transactional RPC -> authoritative snapshot -> map and dialogs.

Drafts survive resizing. Room changes cancel gestures and clear selection/drafts. Reloading reads persisted records. Providers remain independent; mount/focus refreshes and explicit reloads reconcile shared database changes without a centralized frontend store.

## Constraints

- One bundle per deployment and room coordinate; empty cells are not stored.
- Keep three empty cells beyond occupied bounds and never renumber coordinates.
- Removing a bundle deletes its deployment while preserving its equipment and user assignments.
- Revalidate placement, edits, and swaps before committing; failure must not partially update records.
- Persistence enforces uniqueness, foreign keys, authorization, transactional changes, and stale-write rejection.
