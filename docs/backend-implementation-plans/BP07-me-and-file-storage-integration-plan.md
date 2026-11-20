# BP07: Me and File Storage Integration

Status: Complete. Files extraction and Me integration were implemented, verified during development, and accepted by the user after confirming that the feature works.

Transport note: [BP11](BP11-profile-picture-transport-plan.md) later moved profile-picture uploads and previews to authenticated app-origin routes. The browser no longer receives Storage upload tokens, object paths, or expiring preview URLs.

Establish Files as the owner of file lifecycle capabilities, then integrate Me with those capabilities for profile pictures. Connect profile and password changes to persisted data and Supabase Auth. Follow the [backend roadmap](backend-implementation-plan.md), [database contract](BP00-database-contract.md), and [audit conventions](BP04-audit-logging-plan.md).

## Scope and boundaries

- Every active user can change their own name, username, picture, and password. User ID and role remain disabled; role, status, IDs, and Auth linkage cannot be changed through Me.
- Keep profile and password forms separate, with independent validation, Reset/Save controls, pending state, and results. Preserve drafts across responsive layout changes.
- Keep Me's provider, context, hook, actions, and data access feature-owned. Do not introduce a centralized frontend record store or a temporary provider.
- Files is a separate feature under `src/features/files/`. Me consumes its explicit capabilities; Files must not depend on Me's context, provider, actions, or draft types.
- Continue mounting `Picture` directly in `MeForm`, with inline option content. Preserve full-image viewing, existing sizes, and the established popover design.
- Reuse the general FILE table. Profile-image restrictions belong to this flow and its bucket; do not restrict the general file model to images.
- Other attachment flows, changes to credential policy, dashboard integration, and the System Logs viewer remain outside this step.

## Current integration

- App Shell supplies verified profile identity and Auth email. Me owns persisted profile/password actions and explicit picture intent; reusable file responsibilities live under Files.
- FILE metadata, nullable `user.picture_file_id`, and the private `profile-pictures` bucket already exist. The bucket permits JPEG, PNG, and WebP up to 20 MiB.
- The implementation validates uploaded content server-side and restricts direct file/profile writes. Preserve those controls during extraction.
- Current profile audit triggers cover name and picture reference changes. Auth credential events remain explicit after Auth succeeds.
- Keep the implemented keep/replace/remove picture intent and shared `usernamePattern`/`passwordPattern` validation.
- Upload preparation, streamed Storage transfer, authorized reads, image verification, and cleanup are Files-owned. The profile transaction delegates file finalization and cleanup scheduling to internal Files helpers.

## 1. Establish the Files feature boundary

| Owner | Responsibilities |
| --- | --- |
| Files | FILE contracts/metadata access, upload reservations, app-origin Storage transport, content verification, authorized reads, lifecycle state, cleanup claims/retries, and reusable transaction helpers |
| Me | Profile/password snapshots and drafts, picture selection/preview and keep/replace/remove intent, profile-specific eligibility rules, linking/clearing USER.picture_file_id, credential changes, and profile notifications |
| Shared Picture | Display a supplied URL or File, full-image viewing, and supplied edit options; no storage or feature-state dependency |

- Organize Files into responsibility-based `actions/`, `lib/`, `constant/`, and a concise README as needed. Do not create a file-manager page, navigation entry, or provider solely to hold backend utilities. Add context only when Files has actual feature-wide UI state to own.
- Me may call Files' client upload capability and server-only services. Pass explicit file IDs/reservations and verified actor information through typed contracts, rather than importing another feature's provider or state.
- Keep generic FILE types, storage transport, and lifecycle mechanics in Files. Me owns the profile-picture policy; Files enforces it through an explicitly selected, trusted upload purpose. Do not accept arbitrary client-selected buckets, object paths, size limits, or validation rules.
- Implement only the approved profile-picture purpose now. Keep the general model open to other file types without adding new attachment flows or imposing image decoding on every future upload.
- Me's read action asks Files for an authorized picture descriptor/URL. Me's save action asks Files to verify the uploaded object, then coordinates the profile transaction. Neither Me action should call the Storage SDK directly.
- File metadata finalization and cleanup scheduling must be callable as internal database helpers within the Me transaction. Extracting Files must not turn one atomic profile save into separate metadata-save and profile-link RPC commits.
- Files owns the reference-check/cleanup mechanism. The Me integration supplies the USER.picture_file_id relationship and its picture eligibility guard; extend reference checks explicitly when other attachment relationships are introduced.
- Keep `scripts/maintenance/cleanup_files.mjs` as an operational entry point to Files-owned cleanup RPCs. It must not depend on Me code or duplicate its own lifecycle rules.

## 2. Establish the Me contracts and read path

- Add a feature-local read action that verifies the current session and active public profile. Derive both public user ID and Auth UUID server-side; never accept another account as a browser-selected target.
- Return safe profile fields, normalized username derived from Auth email, and owned picture metadata with an immutable app-relative display URL. Never return passwords, tokens, service credentials, object paths, or unrestricted Auth records.
- Obtain picture metadata and authenticated streamed reads through Files; keep Auth/profile reads in Me.
- Keep storage bucket/path in FILE and server-only transport code. An image read failure must not imply image removal.
- Represent picture intent explicitly: keep existing, replace with a selected File, or remove. Keep local preview state separate from saved file identity and its app-relative URL.
- Store the original name, picture reference, and username snapshot for the editing session. Background identity refreshes must not silently replace unsaved drafts or advance their expected snapshot.
- Provide loading/read-error state and persisted values on reload. Show ID/role from authoritative data even when other fields have unsaved changes.

## 3. Enforce the self-service write boundary

- Use one file per action and one file per public RPC. Use arrow syntax for JavaScript/TypeScript functions changed or added during implementation.
- Authenticate every read, upload-authorization, profile-save, password-save, and cleanup/recovery entry point. Reject anonymous, inactive, forged-target, and expired-session requests.
- Files authorizes its file operations and upload purpose independently. Me verifies self-profile access before invoking Files, and Files rechecks the applicable ownership/access rules rather than trusting caller-supplied identity or policy.
- Privileged Auth or Storage clients stay server-only and are created only after authorization. RPCs used by trusted finalization are service-role-only and recheck the actor's active profile.
- Add narrowly scoped self-service audit attribution for Me. Do not reuse the manager-only assertion in a way that excludes TL/Agent or broadens manager permissions.
- Route profile writes and FILE creation through the validated boundary. Review and remove authenticated direct FILE inserts and name/picture updates where they would bypass finalization or required concurrency checks. Preserve approved reads and existing Users management actions.
- Public profile mutation input is limited to name and intended picture changes. Username/password remain Auth data. Reject attempted changes to role, status, IDs, upload owner, bucket, or arbitrary paths.
- Compare the original editable profile snapshot under a row lock. Reject stale edits instead of overwriting an administrator's change. A metadata refresh alone is not a profile edit.

## 4. Prepare, upload, and finalize pictures

Files owns the upload and verification capabilities in this section; Me provides the profile-picture purpose and coordinates linking the verified result.

- Keep the existing JPEG/PNG/WebP and 20 MiB limit in UI, server validation, and bucket settings. Validate actual byte length and image content; do not trust filename extension, browser MIME, or submitted metadata alone.
- Me's browser-callable purpose adapter binds its picture policy on the server and delegates to Files' server-only authenticated preparation action. Files reserves a new random object key under the current Auth UUID folder and returns only a reservation ID and app-relative upload route. The browser cannot supply policy; do not reuse the original filename as the object key.
- Stream uploads through the authenticated Node route so a 20 MiB picture does not pass through a Server Action request. The route creates and retains the signed Storage authorization server-side, then uses the installed SDK's stream support.
- New uploads must not overwrite existing objects. Verify that direct Storage policies and signed-upload options cannot change the object after finalization validation.
- After upload, a Files-owned server service verifies ownership, object existence, actual content type/size, and valid image contents for the trusted profile-picture purpose. Reject invalid content even if its claimed MIME is allowed. Do not expose a browser-callable endpoint that accepts fabricated verification results.
- Only then create FILE metadata and link the profile in one database transaction. Record the original filename as metadata; use the verified bucket, path, MIME, size, and server-derived owner.
- Picture removal clears only the user's picture reference in that transaction. It does not delete a shared or still-referenced object immediately.
- Canceling or resetting an unsubmitted selection only discards its local preview. Upload on submission rather than immediately on file selection to minimize abandoned uploads.

## 5. Save the profile with explicit partial outcomes

The profile form combines name, picture, and username for the user, but Auth, database writes, and Storage do not share one transaction.

1. Verify the actor, validate all submitted values, and read the authoritative account/profile. Normalize username consistently with login and map it to `<username>@gmail.com`.
2. If replacing the image, use Files to prepare/upload/verify the new object. Recheck actor access before trusted finalization.
3. In one Me profile transaction, call Files-owned helpers to finalize FILE metadata and schedule old-file cleanup, alongside Me's name/picture reference changes and original-snapshot check. Audit triggers run in this transaction. The browser cannot submit a supposedly verified metadata object as proof.
4. If username changed, verify the current Auth email still matches the original username, then use the trusted Auth admin API on the server to update this actor's email with confirmation, preserving the existing no-verification-email convention. Let Auth enforce username/email uniqueness.
5. After confirmed Auth success, record the credential event through the established explicit audit boundary. Refresh authoritative profile/Auth data and session identity.

- A failed upload must not change the profile. A stale profile conflict must not trigger the subsequent Auth update.
- If the database stage succeeds but username fails, report which fields saved and which did not. Refresh saved baselines while retaining only the unsaved username change where appropriate; do not present the whole submission as rolled back.
- If Auth succeeds but credential auditing fails, preserve an internal recovery identifier and retry only audit reconciliation. Do not repeat the credential write merely to obtain a log.
- Distinguish rejected, committed, partially committed, and uncertain outcomes. On a lost response, reconcile persisted profile, Auth email, and file references before another write.
- Do not attempt automatic rollback of a successful username change or overwrite a newer profile to simulate a transaction across services.
- Coordinate profile/password credential operations so they cannot race each other, while keeping their drafts and Reset behavior independent.

## 6. Persist password changes independently

- Preserve New password and Repeat password. Render Reset/Save when either is filled; enable Save only when both match and satisfy the shared password pattern.
- Validate again on the server, verify the current actor, and update only that actor's password through the authenticated Auth API. Honor Auth reauthentication/session requirements rather than bypassing them with a privileged password reset.
- Do not add a current-password field or change account/session policy as an incidental implementation choice. If the configured Auth flow requires an extra user step, handle that requirement explicitly.
- Never store or log either password, password hashes, recovery tokens, or form payloads. Keep credentials out of URLs and durable browser storage.
- After confirmed Auth success, emit an explicit credential audit event with deduplication/recovery consistent with Users. Keep its operation identifier internal, not an editable profile field.
- Clear password fields after confirmed success or an uncertain outcome that requires reauthentication/reconciliation. Do not automatically replay password changes after network failures or audit errors.
- Refresh session cookies where required. Preserve the current login when Auth permits it, and handle invalidated sessions through the existing login flow without introducing an unrelated session-revocation policy.

## 7. Handle Storage cleanup and compensation

Files owns cleanup state and processing. Me requests cleanup scheduling inside its profile transaction and may trigger an owner-scoped cleanup pass through Files after commit.

| Failure or operation | Required behavior |
| --- | --- |
| Upload fails | Preserve original profile/picture and the unsaved selection for a deliberate retry |
| Upload succeeds but verification/finalization fails | Clean up only the new unreferenced object; retain the old picture |
| Profile commit is uncertain | Re-read FILE/profile/object references before deleting anything |
| Replacement/removal commits | Show the saved result; clean up the old file only after confirming it is unreferenced |
| Cleanup fails | Keep the successful profile save and retain a durable cleanup task for retry |

- Use protected private cleanup bookkeeping rather than a new public domain entity. Schedule old-file cleanup in the profile transaction; processing remains a trusted server concern.
- Also account for uploads abandoned after a successful upload authorization or interrupted browser session. Reconciliation must distinguish an in-flight upload from an expired abandoned object; use an explicit grace period.
- Before deletion, verify ownership, expected bucket/path, and every supported reference. Coordinate database locks/cleanup claims with picture finalization so a file cannot gain a new reference during cleanup.
- Storage deletion and metadata deletion are separate operations. Use an idempotent state progression: claim an unreferenced cleanup target, delete the object, then remove metadata when safe. A missing object counts as already cleaned; a referenced file must not be deleted.
- Prevent new profile references to a claimed-for-deletion file. Failed cleanup must retain enough information to resume safely, without retaining signed tokens.
- Document the cleanup execution/retry mechanism. Do not claim automatic eventual cleanup unless a durable task processor or documented maintenance execution actually exists.

## 8. Refresh UI and preserve existing composition

- `MeProvider` owns saved values, original snapshots, drafts, image intent, operation state, and recovery results. Components continue consuming `useMe()` without prop threading.
- Delegate upload transport to Files rather than importing the Storage SDK into MeProvider. Keep selected File previews and profile submission state in Me; do not move them into a centralized Files store.
- Keep `Picture` mounted directly in `MeForm`. Pass a stored image URL or local File preview; enable remove/change options for both stored and newly selected images.
- Reset restores the current editing session's saved values and image intent. It must not upload, delete a stored image, or reset the independent password form.
- Disable conflicting submissions and edits while committing. Preserve drafts on validation/conflict failures and responsive resizing.
- Use the existing shared Toast for success/error/partial outcomes rather than adding another notification library. Keep accessible field validation where it helps correct specific input errors.
- Refresh the App Shell actor and affected Me/Users read boundaries after commit. Do not introduce a global frontend record store or silently replace another feature's drafts.
- Ensure an updated username is reflected in current identity and subsequent login. A role/status change from elsewhere must be enforced on the next protected operation.

## 9. Migrations and documentation

- Inspect existing migration history before assigning new versions. Follow the repository's table/constraint/storage/access/trigger/helper/RPC regions; one RPC per migration with a purpose comment.
- Reuse FILE and profile constraints. Put cleanup storage in `private`, its internal operations in `8xx`, and externally called entry points in `9xx`. Keep Storage policy changes in the access region.
- Rename file-only RPCs and migration filenames that currently use `me` in their names to describe file responsibilities, updating every caller, generated type, test, and reference. Keep profile linking and credential RPCs Me-specific. Existing cleanup RPC names already describe Files responsibilities and need not change just for consistency.
- Extract reusable file finalization, reference checks, and cleanup scheduling into individual Files-owned internal helpers. Keep the profile-specific reference guard with the Me integration and preserve trigger-generated auditing.
- Review the bucket configuration, metadata ownership/uniqueness rules, self-profile grants, and authenticated image reads. Do not make the bucket public.
- Keep profile audit events trigger-generated. Safe metadata contains file IDs and whitelisted changes; never signed URLs or credential/image contents. No separate file-event enum is required for this flow.
- Regenerate database types and update the Files and Me READMEs, storage/setup documentation, database contract, maintenance guide, and roadmap references. Describe file infrastructure under Files and profile/credential behavior under Me. Preserve Users/Devices/Bundles/Deployment behavior.
- During initial schema development, edit originals only where permitted; shared deployments require forward migrations. Do not reset the database or rewrite applied history as verification.

## Verification and completion criteria

- Verify the dependency boundary: Files contains no Me context/provider/action/type imports; Me uses Files contracts instead of direct Storage SDK calls. Shared Picture stays presentation-only. No mock-only provider, file-manager UI, or centralized frontend record store is introduced.
- Move generic file validation, Storage, and cleanup tests with Files responsibilities; retain Me profile, credential, and cross-feature transaction checks. Re-run earlier behavior tests after extraction rather than treating them as proof of the new architecture.
- Persist name/username changes and picture upload/replacement/removal across reload and a new session. Verify TL/Agent as well as IT/Executive self-service access.
- Reject forged targets, role/status/ID changes, foreign file references, arbitrary object paths, inactive sessions, unauthorized Storage reads, and direct-write bypasses.
- Reject oversized, unsupported, corrupt, and spoofed-MIME images server-side. Check an allowed image at the size boundary and a file just over it.
- Verify full-image viewing through the app route, reset behavior, local preview cleanup, independent password/profile drafts, pending/progress state, and responsive draft preservation.
- Test stale saves, concurrent picture replacements, reference-versus-cleanup races, duplicate usernames, upload/finalization failures, Auth partial failures, lost responses, and cleanup retries. No failure may delete an active picture.
- Verify transactional profile auditing, no-op suppression, credential-event recovery without repeated Auth writes, and absence of secrets in logs/metadata.
- Test subsequent login with the changed username/password and correct handling of session refresh or reauthentication.
- Run TypeScript, ESLint, rollback-only SQL checks, actual local Storage upload checks, and targeted browser tests using isolated fixtures. Test tooling belongs under test directories, not operational `scripts/`.

Complete when Files owns file lifecycle capabilities independently, Me consumes them without losing atomic profile/file finalization, self-profile and password changes persist, private images can be safely replaced/removed, partial failures have explicit recovery behavior, cleanup is retryable, and authorization/auditing hold outside the UI.

## Implementation and verification

Me retains persisted state, explicit keep/replace/remove picture intent, replacement progress, separate password submission, and partial/uncertain results. Files owns immutable upload preparation, app-origin transport, content verification, metadata/private reads, and cleanup. Me's thin upload action and route handlers bind the server-only profile-picture policy; Files independently verifies the actor. Files imports no Me state, actions, or contracts. Read-only fields and direct `Picture` composition remain intact. Account identity is bound to the editing snapshot.

Database responsibilities follow the existing migration regions: private tables in 201, indexes in 401, access changes in 603, the profile-specific reference guard in 712, self assertion in 808, Files helpers in 809-812, and individual RPCs 925-932. File entry points are `prepare_file_upload`, `get_file_upload`, and `set_file_upload_expiry`; cleanup names remain unchanged. Metadata finalization and cleanup scheduling run inside `save_me_profile`, never as separate commits. Lifecycle object keys use `(bucket, path)` uniqueness. Credential audit completion can record a previously confirmed external change even after later deactivation; new mutations still require an active self identity. Signed audit proof stays in feature memory and is never logged. If that proof and the action response are both lost, the result remains explicitly uncertain; no automatic credential replay is claimed.

Cleanup respects the actual signed upload token expiry plus a grace period, including after a linked image is replaced. Profile saves attempt one owner cleanup batch. `scripts/maintenance/cleanup_files.mjs` retries durable deferred work; no scheduler was silently installed.

Re-ran production build, TypeScript, ESLint (pre-existing unrelated warnings remain), fresh-database migration replay, rollback-only Files/Me lifecycle/access/audit checks, two-session picture/cleanup races, server image decoding/spoof/size checks, actual local private Storage upload/read/overwrite behavior, and local Auth username/session/password behavior. Files checks include fixture non-image metadata, purpose/bucket restrictions, cleanup retry/claim ownership, and internal-helper grants. Profile integration checks prove audit failure rolls back file metadata, reservation changes, and profile linkage together. The browser regression covers failed upload draft retention, retry, and persisted name/picture after reload using a temporary Agent account. Legacy Supabase URL/publishable-key aliases are mapped to browser configuration without exposing the secret key. Temporary Storage/Auth/profile fixtures were cleaned up; append-only fixture audit events remain. The working application's schema and existing user profiles were not changed by these checks.

Migration verification used a separate empty database with only Supabase base definitions, followed by app migrations.

## Acceptance

The user confirmed that the implementation works and approved moving on. BP07 is accepted as complete. The verification summary above records checks performed during implementation; it does not claim that every acceptance scenario was automated. The retained rollback-only database checks are in `supabase/tests/me-files.sql` and `supabase/tests/files-lifecycle.sql`.
