# Devices

## Feature Description

Provides an inventory workspace for finding devices and maintaining their identity, condition, and lifecycle status.

## Capabilities

- Browse, search, and filter inventory.
- View device details and create or edit records.
- Confirm device deletion before removing records.

## Decomposition Rules

- Management composes the list, profile, form, and deletion dialog.
- Components handle presentation and user interaction.
- The provider owns shared workspace state, form drafts, and lifecycle actions.
- Components access workspace state through the feature hook.
- Extract components around distinct responsibilities rather than file length.

## Data Flow

User interaction ? feature hook ? provider action ? data update ? context state ? UI.

Drafts remain separate from saved records. Preserve them across responsive layout changes; clear them when editing ends or its target changes.

## Constraints

- Validate identity and serial-number uniqueness before saving; persistence must also enforce these constraints.
- Preserve existing bundle relationships when editing device details.
- Confirm destructive actions and enforce relationship rules at the data boundary.
