# BP11 Profile Picture Transport

Status — Implemented.

Use the app's origin for My Profile picture uploads and previews in both local and hosted deployments. Preserve the JPEG, PNG, and WebP policy and the 20 MiB upload limit from [BP07](BP07-me-and-file-storage-integration-plan.md).

ESO Initiative Lifecycle provides two useful patterns. Its profile action and authenticated avatar route keep the browser on the app's origin. Its initiative attachments use direct resumable uploads to a browser-reachable Storage origin. Follow the profile route pattern here, with streamed transfers so ITDIMS can keep its current picture limit without buffering the file in a Server Action.

## Responsibilities

- Keep upload reservations, Storage transfers, file metadata reads, byte verification, and cleanup in Files. Me owns the picture policy, the editing draft, and the transaction that links a verified picture.
- Use thin Next.js route handlers to bind the profile picture policy and delegate to Files services. The browser supplies a reservation ID or file ID. The verified session and database records determine the actor, bucket, and object key.
- Keep `Picture` presentation-only. Me continues to supply the local preview or the committed image URL and retains the existing profile and password submission behavior.

## Upload

1. On Save, `preparePicture` validates the draft's expected Auth identity and delegates to Files to reserve a new object through `prepare_file_upload`. Return the reservation ID and a relative upload URL to the client. The reservation stores the approved MIME type, byte count, and immutable object key.
2. The Files client helper sends the raw file with `PUT /api/files/profile-pictures/uploads/[uploadId]`. The handler verifies the active account and loads the reservation through `get_file_upload` using the actor's public and Auth IDs. Recheck the trusted picture policy against the stored bucket and metadata. Require the declared content type to match the reservation and reject a mismatched content length when supplied.
3. Create a signed Storage upload on the server with overwrite disabled. Bind its real expiry with `set_file_upload_expiry` before forwarding bytes, so the existing cleanup grace protects the in-flight transfer. Keep the signed token and object path server-side. Use the installed Storage SDK's stream upload support in the Node handler. Count the actual bytes against the reservation and the policy limit, with cancellation for interrupted or oversized transfers. Return success when the stream matches the reserved byte count and Storage confirms the write.
4. After a successful upload, Me calls `saveProfile` with the reservation ID. Files verifies the stored image's actual MIME type, length, and decoded content. `save_me_profile` finalizes metadata, checks the original profile snapshot, links the verified file, schedules cleanup, and writes the audit event in the existing transaction.
5. On transfer failure, retain the selected file and edits so the user can retry with a fresh reservation. A duplicate transfer cannot overwrite an object. Expired and abandoned objects go through the existing cleanup workflow. Use the existing UUID helper for profile and password operation IDs so saves work when `crypto.randomUUID()` is unavailable on HTTP LAN origins. Preserve credential recovery behavior.

## Upload progress on the picture

- Show a circular progress indicator over the selected picture preview when the user saves a replacement. Selecting a file still shows the local preview immediately, and saving profile text or a password uses the existing pending feedback.
- Let the Files client helper report bytes sent through `XMLHttpRequest.upload` progress events on the same `PUT` route. Me owns the current replacement's progress and passes it to the picture overlay in `MeForm`. Keep the shared `Picture` component independent of uploads and feature state.
- Show a percentage while transfer progress is measurable. Use an indeterminate circle while preparing, awaiting Storage confirmation, or verifying and saving the profile. Label the progress for assistive technology and announce phase changes without announcing each percentage update. A full ring marks the end of byte transfer. The existing success notification follows the completed profile save.
- Clear the overlay when the save settles. On failure, use the existing notification and retain the selected picture for retry. Discard progress from an obsolete save after an account change or unmount.

## Preview

- Have `getMe` return the authorized file metadata and a relative `/api/files/profile-pictures/[fileId]` URL for the saved picture. Use the immutable file ID as the image version so replacement produces a new URL.
- On `GET`, verify the active account, require the requested ID to match its current `picture_file_id`, and apply Files' ownership, bucket, and image policy checks. Stream the object with the authenticated Supabase client so Storage RLS also applies. Return the validated image content type with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Missing, foreign, and superseded pictures return no image bytes.
- Remove the signed-preview URL renewal timer and expiry field when their last consumer is migrated. Keep the existing profile load and focus checks, draft preservation, and replace/remove controls when an image is unavailable.

## Cutover and verification

- Move the direct browser upload and signed preview URL over to the new routes together. Use the default Next.js request buffer configuration. Update the Files README, authentication setup, and BP07 transport references. Reuse the existing tables, RPCs, and Storage policies.
- In a real local Storage round trip, verify upload, replacement, removal, and persisted previews from a phone-sized browser on the LAN app origin with Supabase on loopback. Verify a valid image near 20 MiB in both development and a production build, and confirm the browser uses the app origin for both transfers with the default Next.js buffer configuration.
- Throttle an upload and delay the save response to verify the progress circle, the transition from transfer to saving, and removal of the overlay on success or failure. Verify retry starts fresh and the existing text and password saves use their usual pending feedback.
- Verify denial for anonymous and inactive accounts, another user's reservation or photo ID, expired reservations, and unsupported route methods. Check MIME and byte-count mismatches, oversized and interrupted bodies, duplicate uploads, and corrupt images. Verify a failed or stale save retains the current picture, the draft can be retried, and cleanup removes only eligible objects.
- Run focused browser checks, the existing rollback-only Files and Me SQL checks, TypeScript, and ESLint. Confirm that picture operations preserve audit behavior and that profile and password edits still work independently.

## Implementation and verification

Profile-picture reservations now return only an ID and app-relative upload URL. The authenticated PUT route creates and binds the signed Storage authorization server-side, forwards a counted Web stream through the installed Storage SDK, and rejects policy, MIME, declared-length, and actual-length mismatches. The authenticated GET route requires the current picture reference, rechecks Files metadata and ownership, and streams through the user's Supabase client with private no-store and nosniff headers. Me owns XHR progress phases and its preview overlay; the shared `Picture` remains presentation-only. Signed-preview expiry state and renewal were removed, and profile/password operations use the existing UUID fallback.

Verification used the default Next.js request-body behavior with the configured Cache Components Node runtime. Phone-sized browser round trips in both development and the production build uploaded and read a valid 19,541,266-byte PNG through the app origin with exact preview bytes. The development check also replaced it with a new immutable file URL, removed it, confirmed persistence across reloads and required headers, observed app-origin PUT/GET traffic, and received 401 for anonymous reads/uploads, 404 for foreign, superseded, and removed IDs, and 405 for an unsupported method. Temporary Auth, profile, file, object, and lifecycle fixtures were removed. The production build, TypeScript, focused ESLint, and rollback-only Files and Me SQL suites pass. Full-repository ESLint still reaches an unrelated pre-existing `react-hooks/set-state-in-effect` error in `src/features/dashboard/components/available-devices.tsx`; BP11 files pass lint.
