# Users

## Feature Description

Provides an administration workspace for finding users and managing their profiles, sign-in credentials, and access roles.

## Capabilities

- Browse, search, and filter users.
- View profiles and create or edit user accounts.
- Assign enum roles and manage user activation status.

## Decomposition Rules

- Management composes the workspace layout and its list, profile, and form.
- Components handle presentation and user interaction.
- The provider owns shared workspace state, form drafts, and lifecycle actions.
- Components access workspace state through the feature hook; keep feature concerns within this feature.
- Extract components around distinct responsibilities rather than file length.

## Data Flow

User interaction → feature hook → provider action → data update → context state → UI.

Draft changes remain separate from saved records until submission. Preserve drafts across responsive layout changes; clear them when the editing session ends or its target changes.

## Constraints

- Roles and statuses use the feature constants, not role-table IDs.
- Never display existing passwords or include passwords in profile records.
- Validate input before saving; persistence must also enforce identity and relationship constraints.
- UI visibility does not replace authorization at the data boundary.
