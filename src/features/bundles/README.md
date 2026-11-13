# Bundles

## Feature Description

Groups devices and user assignments into named inventory bundles.

## Capabilities

- Browse and search bundles, including their users and devices.
- Create, view, edit, and delete bundles.
- Add or remove user assignments and device links through searchable pickers.
- Select or clear a deployment target.

## Decomposition Rules

- Management composes the list, profile, form, and deletion dialog.
- The provider owns workspace state, drafts, picker state, and relationship actions.
- Feature components access state through the feature hook.
- Shared pickers accept data and callbacks; they do not depend on bundle context.

## Data Flow

Interaction ? feature hook ? provider action ? records and relationships ? derived bundle details ? UI.

Draft assignments remain separate from saved relationships until submission. Preserve drafts across responsive layout changes; clear them when editing ends or its target changes.

## Constraints

- Bundle names must be unique; empty and undeployed bundles are allowed.
- A deployment reference must resolve to an available deployment record.
- Users can belong to multiple bundles through assignment records.
- A device belongs to at most one bundle; pickers exclude devices linked elsewhere.
- Preserve creation and existing assignment timestamps; update the bundle modification timestamp on save.
- Deletion removes assignment records and releases device links without deleting users or devices.
- Persistence must enforce uniqueness, authorization, and relationship integrity.
