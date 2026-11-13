# Deployment

## Feature Description

Provides a room-specific grid map for placing equipment bundles, inspecting their contents, and managing their locations.

## Capabilities

- Select empty cells to deploy available bundles.
- Edit placed bundle details, users, and devices in dialogs.
- Relocate or swap bundles using long-press dragging.
- Navigate maps through pan, pointer-centered zoom, pinch gestures, and keyboard cell selection.

## Decomposition Rules

- Name modal files `modal-<action>-<entity>.tsx` and components `Modal<Action><Entity>`. Use `create` for creation actions, with visibility named `isModalCreate<Entity>Visible`.
- Workspace composes the map and deployment dialogs.
- The provider owns inline mock data, records, room selection, dialog drafts, picker state, and atomic relationship actions.
- Geometry and domain rules stay independent of canvas nodes. Gesture tracking remains separate from saved coordinates.
- Shared pickers accept data and callbacks rather than deployment context.

## Data Flow

Interaction -> draft or gesture preview -> validated deployment action -> deployment-local records -> map and dialogs.

Drafts survive resizing. Room changes cancel gestures and clear selection/drafts. Leaving the feature or reloading resets the preview. Other workspaces own independent records; cross-feature persistence remains undecided.

## Constraints

- One bundle per deployment and room coordinate; empty cells are not stored.
- Keep three empty cells beyond occupied bounds and never renumber coordinates.
- Removing a bundle deletes its deployment while preserving its equipment and user assignments.
- Revalidate placement, edits, and swaps before committing; failure must not partially update records.
- Production persistence must enforce uniqueness, foreign keys, authorization, and transactional changes.
