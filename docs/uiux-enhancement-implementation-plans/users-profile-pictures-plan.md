# User Profile Pictures

Status — Implemented.

Show current profile pictures in the `/users` list and View panel. In Edit, allow an active IT or Executive administrator to add a first picture or replace an existing one. Apply the existing Users access rules to the target, including inactive accounts. This UI/UX enhancement builds on the [Users workspace](../backend-implementation-plans/BP03-users-integration-plan.md) and [profile picture transport](../backend-implementation-plans/BP11-profile-picture-transport-plan.md).

## List, View, and Edit

- **List.** Use the existing `ListItemSmall` icon slot for a fixed-size, lazy-loaded thumbnail. Use the user icon during loading and when a picture is absent or fails to load. Keep the thumbnail decorative because the row already identifies the user by name. The entire row still opens the profile.
- **View.** Use the shared My Profile picture presentation above the existing profile fields. Show the user icon fallback or let the administrator open the available image at full size.
- **Edit.** Use the same picture section with **Add picture** or **Change picture** in its options menu. Show the local preview and the BP11 progress circle through transfer and save. Keep **Save picture** and **Cancel** in the independent picture form alongside the account form. Enable picture submission only for a valid selection.
- Keep the selected file, original picture ID, progress, and errors in the Users provider, scoped to the editing session and target user. A layout switch between desktop panel and mobile dialog preserves the draft. Cancelling or changing the target discards it. A failed save preserves the selection for retry. A confirmed picture save clears its draft and updates the selected record and loaded list row while preserving unsaved account fields, filters, and pagination.

## Read projection and image delivery

- Add nullable `picture_file_id` to the manager-only `list_users` projection used by list and detail. Return it in Users save/status responses too, so those responses cannot drop a picture from the UI. Keep the picture field in the read result and send it as the expected value only to the picture mutation.
- Reuse the same-origin `GET /api/files/profile-pictures/[fileId]` route. Allow an active user to read their current picture and an active IT/Executive actor to read a picture currently linked to a managed user. Resolve the link server-side. Stream the object through the authenticated Supabase client so Storage RLS applies. Preserve private, no-store responses and the existing image content type safeguards. Use the immutable file ID in the URL so refreshed records pick up replacements.
- Use `?size=thumbnail` for list images. Derive a small square image from the verified source on request, with the existing image byte and decoder limits. Keep one stored source file and load original images for View and Edit. Measure image request volume and payload size on a populated list.

## Ownership and authorized replacement

- The target user's `picture_file_id` is the current image reference. Store new profile images under the target Auth UUID folder. Record the actual uploader in `FILE.uploaded_by` and the actual administrator in the audit event. A target must be able to view and replace their own current picture through My Profile regardless of who uploaded it.
- Add a nullable requester ID to the private lifecycle reservation to bind a management upload to its initiating administrator. Keep the existing owner ID as the target and interpret existing reservations as self-service. Resolve both accounts server-side. Recheck the active manager role and reservation binding at preparation, transfer, and finalization. Keep self-service operations scoped to the signed-in user.
- Update the profile file metadata read predicate, the profile-link guard, and cleanup scheduling to recognize the target's ownership through the current profile reference and target Auth folder as appropriate. Preserve the existing private Storage folder and manager read policies. Authorize the profile-specific operations at the service and SQL boundaries, with client table writes still revoked.
- Add a Users prepare action that binds the shared JPEG, PNG, and WebP policy and 20 MiB limit. Return the opaque reservation ID and the same-origin upload URL. Reuse the Files transfer helper and progress callback. A thin `PUT /api/files/profile-pictures/managed-uploads/[uploadId]` handler resolves the reserved target and delegates to BP11's counted, immutable Storage upload. The server selects the bucket and object key and retains the signed token.
- Use a dedicated service-role-only `replace_user_picture` RPC. After Files verifies the uploaded bytes, the RPC rechecks the manager and reservation, locks the target profile, and compares the original nullable picture ID. In the same transaction, finalize FILE metadata, link the new picture, and schedule cleanup of the old one. Use the existing Users audit context so the trigger records `USER_UPDATED` with the administrator as actor and the edited user as target.
- For a stale picture or an uncertain save result, reload the target's current picture before allowing another save. Concurrent self-service and manager edits must resolve to one current picture. Preserve the original reference on failed transactions and reuse reference-aware cleanup for expired uploads and displaced pictures.

## Implementation and verification

1. Update the authorized Users projection, file ownership checks, and private reservation support in versioned migrations. Reuse the current read and lifecycle entry points where their contracts fit. Preserve RPC grants and update generated database types after the permitted local migration workflow.
2. Implement the authorized image read and thumbnail, management prepare and upload adapters, and atomic picture replacement. Share the server-bound picture policy and presentation-only progress UI across Me and Users where useful. Keep each feature's drafts and actions in its own provider.
3. Connect the list, View, and Edit UI. Update the Users and Files READMEs and the database contract once the access and ownership changes are implemented.
4. Verify list thumbnails, fallbacks, View and Edit on desktop and mobile, progress and retry, and picture-only saves that preserve unsaved account edits. Check filtering, pagination, and image refresh after a replacement, including a later My Profile edit by the target.
5. Verify IT/Executive access and denial for TL, Agent, inactive actors, and anonymous requests to management reads and writes. Check foreign reservation IDs, wrong targets, revoked manager access mid-upload, direct mutation denial, invalid images, stale concurrent edits, transactional audit attribution, and cleanup after replacement or failure. Use rollback-only SQL, real local Storage and browser checks, TypeScript, ESLint, and a production build.

## Implementation and verification

Requester binding, target-owned picture reads and cleanup, and the Users picture projection are in their original migration definitions. The account update definition in 905 runs as a security definer so it can call the private audit helpers after its manager check. The reservation resolver in 813 and the replacement RPC in 947 have their own migrations.

In Chrome against the production build on a LAN origin, IT and Executive users uploaded pictures. The IT test preserved unsaved account fields across a responsive layout switch and a picture save, measured progress during a throttled transfer, and retried a failed transfer. The checks covered pagination across 27 records and an 18.6 MiB upload. A 1.23 MB source produced a 3,138-byte, 112 × 112 WebP thumbnail. A failed thumbnail showed the fallback icon, and an account status change preserved the picture. The target opened and replaced a manager-uploaded picture in My Profile. A stale manager draft reloaded the current picture and retried, and invalid image contents preserved the saved picture.

A fresh migration replay on isolated Supabase passed all seven rollback-only SQL suites and generated the same public database types. The SQL checks covered requester and target binding, active-role checks, audit attribution and rollback, and cleanup. The production build, TypeScript, and focused ESLint passed.
