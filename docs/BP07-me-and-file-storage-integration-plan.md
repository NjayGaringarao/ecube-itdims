# BP07: Me and File Storage Integration

Status: Planned.

Connect the current Me UI to persisted profile data, Supabase Auth, and private picture storage. Follow the [backend roadmap](backend-implementation-plan.md), [database contract](BP00-database-contract.md), and [audit conventions](BP04-audit-logging-plan.md).

## Scope and boundaries

- Every active user can change their own name, username, picture, and password. User ID and role remain disabled; role, status, IDs, and Auth linkage cannot be changed through Me.
- Keep profile and password forms separate, with independent validation, Reset/Save controls, pending state, and results. Preserve drafts across responsive layout changes.
- Keep Me's provider, context, hook, actions, and data access feature-owned. Do not introduce a centralized frontend record store or a temporary provider.
- Continue mounting `Picture` directly in `MeForm`, with inline option content. Preserve full-image viewing, existing sizes, and the established popover design.
- Reuse the general FILE table. Profile-image restrictions belong to this flow and its bucket; do not restrict the general file model to images.
- Other attachment flows, changes to credential policy, dashboard integration, and the System Logs viewer remain outside this step.

## Existing foundations and gaps

- App Shell already supplies verified profile identity and Auth email; Me currently saves only in mounted local state.
- FILE metadata, nullable `user.picture_file_id`, and the private `profile-pictures` bucket already exist. The bucket permits JPEG, PNG, and WebP up to 20 MiB.
- Current file-insert policies trust client-provided metadata. Finalization must verify actual uploaded content and prevent bypassing that verification.
- Current profile audit triggers cover name and picture reference changes. Auth credential events remain explicit after Auth succeeds.
- Current picture drafts use `File | null`; this cannot distinguish retaining an existing stored image from removing it.
- The current provider duplicates username validation inline. Use `usernamePattern` and `passwordPattern` from `src/constants/regex.ts`.

## 1. Establish the Me contracts and read path

- Add a feature-local read action that verifies the current session and active public profile. Derive both public user ID and Auth UUID server-side; never accept another account as a browser-selected target.
- Return safe profile fields, normalized username derived from Auth email, and owned picture metadata with a short-lived authorized display URL. Never return passwords, tokens, service credentials, or unrestricted Auth records.
- Keep storage bucket/path in FILE, not signed URLs. Refresh an expired display URL without resetting the form or changing its dirty state. An image read failure must not imply image removal.
- Represent picture intent explicitly: keep existing, replace with a selected File, or remove. Keep local preview state separate from saved file identity and its expiring URL.
- Store the original name, picture reference, and username snapshot for the editing session. Background identity refreshes must not silently replace unsaved drafts or advance their expected snapshot.
- Provide loading/read-error state and persisted values on reload. Show ID/role from authoritative data even when other fields have unsaved changes.

## 2. Enforce the self-service write boundary

- Use one file per action and one file per public RPC. Use arrow syntax for JavaScript/TypeScript functions changed or added during implementation.
- Authenticate every read, upload-authorization, profile-save, password-save, and cleanup/recovery entry point. Reject anonymous, inactive, forged-target, and expired-session requests.
- Privileged Auth or Storage clients stay server-only and are created only after authorization. RPCs used by trusted finalization are service-role-only and recheck the actor's active profile.
- Add narrowly scoped self-service audit attribution for Me. Do not reuse the manager-only assertion in a way that excludes TL/Agent or broadens manager permissions.
- Route profile writes and FILE creation through the validated boundary. Review and remove authenticated direct FILE inserts and name/picture updates where they would bypass finalization or required concurrency checks. Preserve approved reads and existing Users management actions.
- Public profile mutation input is limited to name and intended picture changes. Username/password remain Auth data. Reject attempted changes to role, status, IDs, upload owner, bucket, or arbitrary paths.
- Compare the original editable profile snapshot under a row lock. Reject stale edits instead of overwriting an administrator's change. A metadata or signed-URL refresh alone is not a profile edit.

## 3. Prepare, upload, and finalize pictures

- Keep the existing JPEG/PNG/WebP and 20 MiB limit in UI, server validation, and bucket settings. Validate actual byte length and image content; do not trust filename extension, browser MIME, or submitted metadata alone.
- Use an authenticated upload-preparation action to issue a short-lived signed upload authorization for a new random object key under the current Auth UUID folder. Do not reuse the original filename as the object key.
- Upload directly to Storage so a 20 MiB picture does not pass through a default-size Server Action request. Check the installed SDK and Next.js documentation before choosing the concrete upload API.
- New uploads must not overwrite existing objects. Verify that direct Storage policies and signed-upload options cannot change the object after finalization validation.
- After upload, a trusted server action verifies ownership, object existence, actual content type/size, and valid image contents using an appropriate server-side decoder. Reject invalid content even if its claimed MIME is allowed.
- Only then create FILE metadata and link the profile in one database transaction. Record the original filename as metadata; use the verified bucket, path, MIME, size, and server-derived owner.
- Picture removal clears only the user's picture reference in that transaction. It does not delete a shared or still-referenced object immediately.
- Canceling or resetting an unsubmitted selection only discards its local preview. Upload on submission rather than immediately on file selection to minimize abandoned uploads.

## 4. Save the profile with explicit partial outcomes

The profile form combines name, picture, and username for the user, but Auth, database writes, and Storage do not share one transaction.

1. Verify the actor, validate all submitted values, and read the authoritative account/profile. Normalize username consistently with login and map it to `<username>@gmail.com`.
2. If replacing the image, prepare/upload/verify the new object. Recheck actor access before trusted finalization.
3. Commit FILE metadata, name/picture changes, and old-file cleanup scheduling atomically, comparing the original profile snapshot. Audit triggers run in this transaction.
4. If username changed, verify the current Auth email still matches the original username, then use the trusted Auth admin API on the server to update this actor's email with confirmation, preserving the existing no-verification-email convention. Let Auth enforce username/email uniqueness.
5. After confirmed Auth success, record the credential event through the established explicit audit boundary. Refresh authoritative profile/Auth data and session identity.

- A failed upload must not change the profile. A stale profile conflict must not trigger the subsequent Auth update.
- If the database stage succeeds but username fails, report which fields saved and which did not. Refresh saved baselines while retaining only the unsaved username change where appropriate; do not present the whole submission as rolled back.
- If Auth succeeds but credential auditing fails, preserve an internal recovery identifier and retry only audit reconciliation. Do not repeat the credential write merely to obtain a log.
- Distinguish rejected, committed, partially committed, and uncertain outcomes. On a lost response, reconcile persisted profile, Auth email, and file references before another write.
- Do not attempt automatic rollback of a successful username change or overwrite a newer profile to simulate a transaction across services.
- Coordinate profile/password credential operations so they cannot race each other, while keeping their drafts and Reset behavior independent.

## 5. Persist password changes independently

- Preserve New password and Repeat password. Render Reset/Save when either is filled; enable Save only when both match and satisfy the shared password pattern.
- Validate again on the server, verify the current actor, and update only that actor's password through the authenticated Auth API. Honor Auth reauthentication/session requirements rather than bypassing them with a privileged password reset.
- Do not add a current-password field or change account/session policy as an incidental implementation choice. If the configured Auth flow requires an extra user step, handle that requirement explicitly.
- Never store or log either password, password hashes, recovery tokens, or form payloads. Keep credentials out of URLs and durable browser storage.
- After confirmed Auth success, emit an explicit credential audit event with deduplication/recovery consistent with Users. Keep its operation identifier internal, not an editable profile field.
- Clear password fields after confirmed success or an uncertain outcome that requires reauthentication/reconciliation. Do not automatically replay password changes after network failures or audit errors.
- Refresh session cookies where required. Preserve the current login when Auth permits it, and handle invalidated sessions through the existing login flow without introducing an unrelated session-revocation policy.

## 6. Handle Storage cleanup and compensation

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

## 7. Refresh UI and preserve existing composition

- `MeProvider` owns saved values, original snapshots, drafts, image intent, operation state, and recovery results. Components continue consuming `useMe()` without prop threading.
- Keep `Picture` mounted directly in `MeForm`. Pass a stored image URL or local File preview; enable remove/change options for both stored and newly selected images.
- Reset restores the current editing session's saved values and image intent. It must not upload, delete a stored image, or reset the independent password form.
- Disable conflicting submissions and edits while committing. Preserve drafts on validation/conflict failures and responsive resizing.
- Use the existing shared Toast for success/error/partial outcomes rather than adding another notification library. Keep accessible field validation where it helps correct specific input errors.
- Refresh the App Shell actor and affected Me/Users read boundaries after commit. Do not introduce a global frontend record store or silently replace another feature's drafts.
- Ensure an updated username is reflected in current identity and subsequent login. A role/status change from elsewhere must be enforced on the next protected operation.

## 8. Migrations and documentation

- Inspect existing migration history before assigning new versions. Follow the repository's table/constraint/storage/access/trigger/helper/RPC regions; one RPC per migration with a purpose comment.
- Reuse FILE and profile constraints. Put cleanup storage in `private`, its internal operations in `8xx`, and externally called entry points in `9xx`. Keep Storage policy changes in the access region.
- Review the bucket configuration, metadata ownership/uniqueness rules, self-profile grants, and authenticated image reads. Do not make the bucket public.
- Keep profile audit events trigger-generated. Safe metadata contains file IDs and whitelisted changes; never signed URLs or credential/image contents. No separate file-event enum is required for this flow.
- Regenerate database types and update the Me README, storage/setup documentation, database contract, and roadmap references. Preserve Users/Devices/Bundles/Deployment behavior.
- During initial schema development, edit originals only where permitted; shared deployments require forward migrations. Do not reset the database or rewrite applied history as verification.

## Verification and completion criteria

- Persist name/username changes and picture upload/replacement/removal across reload and a new session. Verify TL/Agent as well as IT/Executive self-service access.
- Reject forged targets, role/status/ID changes, foreign file references, arbitrary object paths, inactive sessions, unauthorized Storage reads, and direct-write bypasses.
- Reject oversized, unsupported, corrupt, and spoofed-MIME images server-side. Check an allowed image at the size boundary and a file just over it.
- Verify full-image viewing, signed-URL renewal, reset behavior, local preview cleanup, independent password/profile drafts, pending state, and responsive draft preservation.
- Test stale saves, concurrent picture replacements, reference-versus-cleanup races, duplicate usernames, upload/finalization failures, Auth partial failures, lost responses, and cleanup retries. No failure may delete an active picture.
- Verify transactional profile auditing, no-op suppression, credential-event recovery without repeated Auth writes, and absence of secrets in logs/metadata.
- Test subsequent login with the changed username/password and correct handling of session refresh or reauthentication.
- Run TypeScript, ESLint, rollback-only SQL checks, actual local Storage upload checks, and targeted browser tests using isolated fixtures. Test tooling belongs under test directories, not operational `scripts/`.

Complete when self-profile and password changes persist, private images load and can be safely replaced/removed, partial failures have explicit recovery behavior, cleanup is retryable, authorization and auditing hold outside the UI, and existing feature composition is preserved.
