# Users

## Feature Description

Provides an administration workspace for finding users and managing their profiles, sign-in credentials, and access roles.

## Capabilities

- Browse, search, and filter persisted users with cursor pagination.
- `/users?selected_id=<id>` opens and highlights that profile in view mode, loading it by ID regardless of current filters or pagination.
- View profiles and create or edit user accounts.
- Show private picture thumbnails in the user list, user pickers, and user assignment lists; show full pictures in profile view. IT and Executive administrators can add or replace a picture in Edit.
- Assign enum roles and manage user activation status.

## Decomposition Rules

- Management composes the workspace layout and its list, profile, and form.
- Components handle presentation and user interaction.
- The provider owns shared workspace state, form drafts, and lifecycle actions.
- Components access workspace state through the feature hook; keep feature concerns within this feature.
- Extract components around distinct responsibilities rather than file length.

## Data Flow

User interaction → feature hook → provider action → authorized server action → Auth/database operation → safe user result → context state → UI.

Reads derive usernames from Auth email through a manager-only database function. Public profiles retain business IDs and separate Auth UUIDs. Passwords exist only in drafts and server mutation inputs; credentials never enter list/profile results or audit metadata.

Profile mutations and their logs commit together. Auth operations run separately; partial failures keep the draft and report which work needs retry or administrative recovery. Provisioning retries reconcile the operation's Auth account before cleanup. The provider owns request/pending states and ignores stale search responses.

Database triggers generate public USER audit events, including direct SQL and approved self-profile writes. RPCs supply verified transaction-scoped actor context without inserting profile logs themselves. Initial setup and application reconstruction use restricted system sources. Credential events remain explicit after Auth succeeds and are correlated separately from profile events.

Draft changes remain separate from saved records until submission. Preserve drafts across responsive layout changes; clear them when the editing session ends or its target changes.

Picture edits use a separate draft and save action inside Edit. The Users provider applies the confirmed picture reference to the selected profile and loaded row. Files handles upload, verification, and cleanup through the shared picture policy. See the [User Profile Pictures plan](../../../docs/uiux-enhancement-implementation-plans/users-profile-pictures-plan.md).

## Constraints

- Roles and statuses use the feature constants, not role-table IDs.
- Never display existing passwords or include passwords in profile records.
- Validate input before saving; persistence must also enforce identity and relationship constraints.
- UI visibility does not replace authorization at the data boundary.
- Once provisioned, at least one active IT/Executive account must remain. Database triggers reject disabling, demoting, or deleting the last active manager, including concurrent requests.
