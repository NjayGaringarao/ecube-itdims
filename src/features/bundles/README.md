# Bundles

## Feature Description

Groups devices and user assignments into named inventory bundles.

## Capabilities

- Browse and search bundles, including their users and devices.
- Open assigned user and device records from the bundle profile or edit form.
- Create, view, edit, and delete bundles.
- Add or remove user assignments and device links through searchable pickers.
- Preserve or clear a deployment; use the Deployment map for new placements.
- Export every bundle matching the active search and deployment filter as a manager-authorized CSV of users and official device assignments.
- Require a reason for bundle creation, edits, and deletion; record it in System Logs.

## Decomposition Rules

- Management composes the list, profile, form, and shared change-reason dialog.
- The provider owns workspace state, drafts, picker state, and relationship actions.
- Feature components access state through the feature hook.
- Shared pickers accept data and callbacks; they do not depend on bundle context.

## Data Flow

Interaction -> feature hook -> provider -> authorized server action -> transactional RPC -> refreshed records and relationships -> UI.

Draft assignments remain separate from saved relationships until submission. Preserve drafts across responsive layout changes; clear them when editing ends or its target changes.

## Constraints

- Bundle names must be unique; empty and undeployed bundles are allowed.
- A deployment represents an occupied cell; undeployed bundles have no deployment record.
- Users can belong to multiple bundles through assignment records.
- A device belongs to at most one bundle; pickers exclude devices linked elsewhere.
- Preserve creation and existing assignment timestamps; update the bundle modification timestamp on save.
- Deletion removes assignment records and releases device links without deleting users or devices.
- Persistence must enforce uniqueness, authorization, and relationship integrity.

Reads use server-side search and cursor pagination. Providers keep local query/draft state; the database owns saved records. Refreshes preserve drafts, and writes compare the original bundle revision. Resolve a conflict by refreshing and reviewing/resetting the draft before saving again.

CSV export uses a separate bounded read and never depends on the provider's loaded pages. Device columns use official `device.bundle_id` assignments: borrowed-out devices remain with their source bundle, borrowed-in devices are excluded from the receiver, and non-workstation types are retained in the `Others` column.
