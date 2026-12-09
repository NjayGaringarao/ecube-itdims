# Database Contract

This contract refines the supplied ERD for backend integration. It does not introduce migrations or change the current UI. Names below follow the ERD (`public.user`, `public.file`, and `public.system_log`); quote identifiers in SQL where necessary.

## Conventions

- All fields are required unless marked nullable. All primary keys are immutable.
- User and device IDs are manually supplied, trimmed, nonempty `text`. Supabase generates the Auth UUID stored in USER.auth_id. Other IDs are generated UUIDs.
- Timestamps use `timestamptz` with database defaults of `now()`. The database maintains `bundle.updated_at` on bundle edits and membership changes.
- Names and supplied device details must be trimmed and nonempty. Unique names and serial numbers are compared case-insensitively using unique expression indexes on `lower(...)`.
- Foreign keys are indexed, except where a primary key or unique index already provides the required index.

## Tables

### USER

| Field | Type | Rule |
| --- | --- | --- |
| id | text | Primary key; admin-supplied user ID, such as `2024-11-0001` |
| auth_id | uuid | Unique FK to `auth.users.id` |
| role | RoleEnum | Explicitly selected on account creation |
| picture_file_id | uuid | Nullable FK to FILE |
| name | text | Nonempty |
| status | UserStatusEnum | Default `ACTIVE` |

IT and Executive administrators create users through the users page using the existing business ID format. The trusted server creates the Auth account, then stores its generated UUID in `auth_id` alongside the admin-supplied public `id`. Both identifiers remain immutable after creation. Supabase's [profile relationship guide](https://supabase.com/docs/guides/auth/managing-user-data) describes referencing the managed Auth identity with a UUID.

Application relationships reference `public.user.id`. Session identity resolves through `public.user.auth_id = auth.uid()`; authorization must not compare the business ID directly with the Auth UUID. The unique, required `auth_id` prevents multiple public profiles from sharing an Auth account.

Each public user has exactly one Auth account. Username and password are not stored here. Username is the Auth email local part, and login maps it to `<username>@gmail.com`. Creation and username changes must use the same normalization and validation. Public reads must expose a safe user projection rather than granting access to `auth.users`.

Inactive users cannot access protected data even if an existing Auth session remains valid. Use deactivation rather than routine hard deletion. Account provisioning must handle failure between Auth creation and profile creation, including cleanup of an orphaned account.

After the first active administrator is provisioned, at least one active IT/Executive account must remain. Disabling, demoting, or deleting the last active manager is rejected by database triggers, including concurrent requests. This is a combined count across both management roles, not a separate minimum for each role.

### FILE

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key |
| bucket | text | Storage bucket identifier |
| path | text | Storage object key |
| original_name | text | Original filename; replaces ambiguous `name` |
| mime_type | text | Validated content type |
| size_bytes | bigint | Nonnegative |
| uploaded_by | text | Nullable FK to USER.id for the actor who uploaded the file |
| created_at | timestamptz | Database generated |

Unique `(bucket, path)`. Store object identifiers rather than expiring signed URLs or file contents. This table supports images, documents, and other future file types; attachment-specific restrictions belong to their upload flow. Profile pictures accept JPEG, PNG, and WebP up to 20 MB (20 * 1024 * 1024 bytes), enforced consistently by the UI, backend, and storage bucket configuration.

Use private storage and authorized access. Upload, metadata creation, and storage cleanup require compensation because storage operations are not part of a database transaction. Replace a picture by linking the new file before cleaning up the old unreferenced file. Do not delete an object still referenced elsewhere.

### ROOM

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key; stable seed IDs |
| name | text | Nonempty; case-insensitively unique |

Seeded reference records; normal UI operations do not create rooms.

### DEPLOYMENT

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key |
| room_id | uuid | FK to ROOM |
| name | text | Nonempty |
| coordinate_x | integer | Signed grid coordinate |
| coordinate_y | integer | Signed grid coordinate |
| type | DeploymentTypeEnum | Explicitly selected |

Unique `(room_id, coordinate_x, coordinate_y)`. Coordinates describe grid cells, independent of zoom and viewport pixels. Deployment names are labels and need not be unique.

Each deployment represents an occupied cell with exactly one bundle. Create the deployment and attach its bundle in one transaction. Removing or moving away its bundle deletes the old deployment record; moving the same deployment within a room can update its coordinates. Swaps must be atomic and avoid intermediate coordinate uniqueness conflicts.

### BUNDLE

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key |
| name | text | Nonempty; case-insensitively unique |
| deployment_id | uuid | Nullable, unique FK to DEPLOYMENT |
| updated_at | timestamptz | Database maintained |
| created_at | timestamptz | Database generated |

A bundle can be undeployed, contain zero or more devices, and be shared by zero or more users. Unique `deployment_id` prevents multiple bundles occupying the same deployment. A deferred constraint trigger must also reject any deployment left without a bundle at transaction commit; the FK and unique constraint alone do not enforce that direction.

### USER_BUNDLE

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key |
| user_id | text | FK to USER.id |
| bundle_id | uuid | FK to BUNDLE |
| created_at | timestamptz | Database generated |

Unique `(user_id, bundle_id)`. This is current membership, not assignment history. Removing a user removes only the link; it does not replace other bundle users or delete their account.

### DEVICE

| Field | Type | Rule |
| --- | --- | --- |
| id | text | Primary key; manually supplied asset ID |
| bundle_id | uuid | Nullable FK to BUNDLE |
| type | DeviceTypeEnum | Explicitly selected |
| brand | text | Nullable; blank input is stored as null |
| model | text | Nullable; blank input is stored as null |
| serial_no | text | Nullable; supplied values are case-insensitively unique |
| remarks | text | Nullable; trimmed; blank input is stored as null; at most 1,000 characters |
| condition | DeviceConditionEnum | Explicitly selected |
| status | DeviceStatusEnum | Default `INVENTORY` |

A device belongs to at most one bundle. Availability is derived from `bundle_id`; do not store a second availability column. An available device is unbundled, has `INVENTORY` status, and has no active borrow. The inventory In use filter includes officially allocated or actively borrowed devices.

Brand, model, serial_no, and remarks are optional in forms and imports. Omitted, null, or blank details are normalized to null. Remarks support multiline text and are limited to 1,000 characters. ID, type, condition, and status remain required. Multiple null serial numbers are allowed; supplied serial numbers remain case-insensitively unique.

Device audit events include remarks when created, changed, cleared, or deleted. Borrow creation-event device snapshots include remarks; historical snapshots without the field remain valid.

Retain that distinction for initial integration: status and assignment are independent, and a status change does not silently detach a device. Whether disposal should require detachment is a future business-policy decision, not an implicit constraint.

### SYSTEM_LOG

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | Generated primary key |
| title | text | Nonempty event summary |
| type | SystemLogTypeEnum | Supported event type |
| metadata | jsonb | Object; default `{}` |
| created_at | timestamptz | Database generated |

Append-only, generated by trusted backend operations. Include actor ID, affected record IDs, and safe change details in metadata. Never include passwords, tokens, or privileged credentials. Preserve historical identifiers even if their records are later removed. Index `(created_at, id)` for stable pagination and `(type, created_at, id)` for type filtering.

Metadata also captures the historical labels required for human interpretation: actor and target user names, room names in deployment snapshots, user names in bundle membership snapshots, and source/receiving bundle names and members in borrow events. IDs remain authoritative and labels are immutable event-time context. Readers must not replace missing historical labels with current entity state.

Public USER events are generated by database triggers in the same transaction as the mutation. Relevant changes are name, role, status, and picture_file_id; no-op updates emit nothing. Authenticated writes derive their actor from the verified session. Service RPCs establish protected transaction-scoped attribution before writing; script provisioning and manual SQL use explicit system sources with a null human actor. Credential events remain explicit after the separate Auth operation succeeds.

Device inserts, meaningful updates, status transitions, and deletions are also audited by database triggers. A status transition emits both `DEVICE_UPDATED` and `DEVICE_STATUS_CHANGED`; a no-op emits nothing. Device management uses verified manager attribution, while application reconstruction uses the service-only `restore_application` RPC and emits one `SYSTEM_RESTORED` event under explicit system source `application-restore`. Only that RPC's protected batch context suppresses per-entity audit triggers; update/delete RPCs reject stale snapshots under row locks. Device writes through authenticated clients go through authorized server operations rather than direct table grants.

## Enums

| Enum | Values |
| --- | --- |
| RoleEnum | `EXECUTIVE`, `TL`, `IT`, `AGENT` |
| UserStatusEnum | `ACTIVE`, `INACTIVE` |
| DeviceTypeEnum | `MACHINE`, `KEYBOARD`, `MOUSE`, `HEADSET`, `WEBCAM`, `ROUTER`, `SWITCH`, `FIREWALL`, `LOAD_BALANCER`, `CHAIR`, `NETWORK_CABINET`, `PSU` |
| DeviceConditionEnum | `NEW`, `GOOD`, `FAIR`, `POOR` |
| DeviceStatusEnum | `INVENTORY`, `FOR_DISPOSAL`, `DISPOSED` |
| DeploymentTypeEnum | `WORKSTATION`, `NETWORK` |
| SystemLogTypeEnum | `USER_CREATED`, `USER_UPDATED`, `USER_DISABLED`, `DEVICE_CREATED`, `DEVICE_UPDATED`, `DEVICE_STATUS_CHANGED`, `DEVICE_DELETED`, `BUNDLE_CREATED`, `BUNDLE_UPDATED`, `BUNDLE_DELETED`, `DEPLOYMENT_CREATED`, `DEPLOYMENT_UPDATED`, `DEPLOYMENT_DELETED` |

The deployment events extend the current feature constants; update those constants during integration. Record deployment creation, edits/moves, and deletion using their corresponding events. File changes can be included in related user events without introducing file event types yet.

## Deletion and transaction rules

| Operation | Result |
| --- | --- |
| Delete Auth account | Restrict while its public USER exists; use a controlled administrative cleanup flow |
| Delete USER | Restricted while USER_BUNDLE links exist; normally deactivate instead. FILE.uploaded_by becomes null |
| Delete FILE metadata | Referencing USER.picture_file_id becomes null; storage cleanup is explicit |
| Delete ROOM | Restrict while deployments reference it |
| Delete BUNDLE | Cascade USER_BUNDLE links; set DEVICE.bundle_id to null; delete its deployment in the same transaction |
| Remove bundle from cell | Set BUNDLE.deployment_id to null and delete its deployment in the same transaction |
| Delete DEPLOYMENT | Restrict while a bundle references it; detach through the operation above |
| Delete DEVICE | Explicit administrative action; disposal normally preserves the record |
| Delete SYSTEM_LOG | Not permitted through normal application operations |

Bundle edits must atomically update the bundle, user links, device assignments, deployment changes, and relevant logs. Check assignment eligibility under transaction locks or conditional updates to prevent concurrent operations taking the same device or bundle. Database mutations and their logs should commit together; Auth and storage operations require separate recovery handling.

## Remaining integration decisions

- IT and Executive can perform all existing management actions and read system logs. Every active user can edit their own picture, name, username, and password, but not their own ID, role, or status through My Profile. TL/Agent page access is limited to Dashboard and My Profile. See the [authorization plan](BP02-authentication-and-authorization-plan.md) and Dashboard scope below.
- Username syntax follows My Profile validation: lowercase letters/digits separated by single dots or underscores. Login trims and lowercases input; account provisioning confirms Auth email without sending verification mail.
- Bundle edits, deletion confirmations, and placement operations compare the original `updated_at` under transaction locks. Placement changes advance the owning bundle revision; swaps check both bundles. Inventory mutation RPCs acquire a shared transaction advisory lock before row locks to avoid cross-feature lock inversion.

These decisions do not require additional entities in the ERD.

## Dashboard reads

IT/Executive see inventory counts by type and available-device lists. Availability requires `device.bundle_id IS NULL`, `device.status = INVENTORY`, and no active borrow. Count and list reads use the same predicate.

All roles see read-only bundles explicitly linked through `USER_BUNDLE`, their devices, active incoming and outgoing borrows, and nullable deployment/room details. Shared membership exposes the same bundle to each linked user; it does not expose the other members' profiles. Assigned devices retain their actual condition/status, including disposal states. Personal bundle pages are bounded by UUID cursor, with complete device projections per returned bundle.

The personal read RPC derives its actor from the verified session and active public profile. It accepts no user target and exposes only the approved projection. It adds no raw table policies or write permissions to TL/Agent. Removing membership or deactivating an account removes access on the next read. See [BP09](BP09-dashboard-integration-plan.md).

For a deployed bundle, the dashboard room map requires an active account linked to that bundle. The map includes the room identity and name, the bundle's placement identity and coordinates, and the coordinates, type, workspace name, bundle name, and linked member display names for every placement in the same room. The projection omits member account details, devices, and unrelated rooms. Undeployed bundles have no room map. See [BP10](BP10-dashboard-deployment-map-plan.md).

## Bundle and deployment integration

Bundle and relationship audit triggers retain a protected transaction before-image and emit one meaningful bundle event per affected bundle at deferred processing. Deployment triggers log placement changes; existing Device triggers log assignment changes. Trusted actions establish verified attribution; timestamp-only changes produce no bundle event. Before-images are drained within the transaction, and audit failure aborts the mutation.

Bundle reads use a stable UUID cursor and literal name/user/device search. Map and picker snapshots are complete and avoid default PostgREST row truncation. Related records are currently returned in the snapshot in full; larger inventories may require independently paged picker queries without changing provider ownership. New placements are created through the map; bundle forms preserve or clear an existing placement.

## Me and Files integration

Files owns generic metadata, app-origin upload/read transport, verification, lifecycle locks, reference checks, and cleanup. Me and Users apply the same profile-picture policy. Their picture mutations call internal Files helpers for metadata finalization and cleanup scheduling in the transaction that updates USER.picture_file_id. Private lifecycle keys are unique by `(bucket, path)`.

Self-service writes derive the public and Auth identity from the verified active session. Client direct profile mutations and FILE inserts are revoked; trusted finalization rechecks identity and compares the original name/picture snapshot under a row lock. ID, Auth linkage, role, and status remain unchanged. Profile triggers use source `me`; confirmed credential events are explicit and deduplicated.

FILE remains a general object-location model. Private lifecycle records track upload reservations and cleanup claims, without adding a public attachment entity. New profile images use random keys under the owner's Auth UUID, are uploaded without upsert, and are decoded server-side before metadata creation. Profile images are JPEG/PNG/WebP up to 20 MiB, with a 40-million-pixel decoder resource bound.

Active IT and Executive administrators can replace the picture of an existing user in Users. The reservation's owner is the target account and its requester is the administrator. Recheck the active requester and target binding throughout the upload and replacement. Store the file under the target Auth UUID and record the uploader in FILE. The replacement transaction compares the original picture ID under a row lock and records the verified administrator through the profile audit trigger with source `users-management`.

Profile picture reads use the current USER.picture_file_id reference. The active target can read their own picture and active managers can read current pictures from Users. Metadata and Storage reads stay subject to RLS. The thumbnail is derived on request from the same source file. See the [User Profile Pictures plan](../uiux-enhancement-implementation-plans/users-profile-pictures-plan.md).

Replacement/removal commits the new reference before old-file cleanup. Objects remain until at least three hours after reservation and one hour after the actual signed upload authorization expires. Cleanup claims prevent new references; the worker rechecks current references and deletes object bytes before removing metadata. Failures back off and interrupted claims expire for retry. All current references are USER.picture_file_id; new attachment relationships must extend the reference checks before using cleanup.

Auth/database/Storage operations are separate. Partial outcomes are returned explicitly. Protected credential reservations prevent immediate competing/repeated writes; uncertain reservations are held for five minutes. Signed, short-lived recovery proof permits audit-only completion after a confirmed Auth response; it contains no passwords and remains in feature memory. A lost response without proof is reported as uncertain rather than fabricating an audit result or automatically repeating the Auth mutation.

## Device borrowing

`DEVICE_BORROW` stores active loans only. Each row has its own UUID, device ID, nullable source bundle ID (null means unallocated inventory), receiving bundle ID, request UUID, and creation time. A source/receiving pair is a read-time grouping, not a stored entity. Multiple selected devices are inserted atomically. The request UUID remains an idempotency key after rows are returned: retries compare the original pair and device set against append-only `BORROW_CREATED` events.

Only active IT and Executive administrators can create and return borrows. Creation checks the reviewed source against the device's current official allocation and requires `INVENTORY` status. A unique constraint permits one active borrow per device. Inventory writes serialize with borrow changes, and an active borrow blocks changes to the device's allocation or status. Returning deletes that active row and writes an attributed `BORROW_RESOLVED` event in the same transaction. The append-only event snapshots preserve creation/return time, actor, request, device attributes, and source/receiving bundle labels and members. Active rows' device and bundle references prevent their deletion; after return, no borrow foreign key blocks hard deletion. Audit actor details stay in management reads. New borrows do not collect a reason.

The personal dashboard derives three lists through bundle membership. **Devices** shows officially assigned devices with no active borrow. **Borrow In** shows active borrows received by the bundle, and **Borrowed Out** shows active borrows sourced from it. Borrow sections appear only when populated. Counterpart bundle names display as plain text. See the [borrowing plan](../uiux-enhancement-implementation-plans/device-borrowing-plan.md).
