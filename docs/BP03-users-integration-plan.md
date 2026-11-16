# Users Backend Integration Plan

Part 3 of the [backend implementation plan](backend-implementation-plan.md). Replace the Users workspace's inline records and local mutations with persisted operations while preserving its decomposition and responsive forms.

## Scope and access

- Active IT and Executive users can list/search/view users, create accounts, edit names/usernames/passwords/roles/statuses, and activate or disable accounts.
- TL, Agent, inactive users, and anonymous requests cannot access these administrative operations, including direct server-action/API calls.
- Keep the business USER.id editable during creation and immutable afterward. Supabase generates the separate USER.auth_id.
- Username remains derived from Auth email; do not add it or passwords to public USER.
- No user deletion, picture management, public signup, or Me save integration is introduced in this step. Other feature providers retain their own data and persistence boundaries.

## Feature structure and data flow

Keep `UsersManagement` and its children using `useUsers()` without passing workspace state through mounting props. The provider owns drafts, selection, query/filter state, request state, and lifecycle actions. Add feature-local server actions, server-only data access, and validation/types as needed; do not move feature records into App Shell or a shared provider.

Read flow: list/filter interaction -> Users provider -> authorized server action -> bounded database query -> safe user DTOs -> context -> list/profile.

Write flow: draft -> client validation -> authorized server action -> server validation -> Auth/profile operation -> refreshed DTOs and session presentation -> provider state. Server operations independently resolve the actor; client context and submitted actor IDs are not authority.

## Implementation sequence

### 1. Define transport and validation contracts

- Separate safe user results from create/update inputs. Include passwords only in mutation inputs; never return them or store them in saved user records. Keep auth_id internal unless a specific server operation needs it.
- Normalize names and usernames, trim business IDs, and validate roles/statuses using supported enum values. Reuse `src/constants/regex.ts` for username and password rules. Keep existing form length limits consistent with server validation.
- Require a password on creation; leave it optional on edit, where an empty password means unchanged. Never trim passwords.
- Fix the current New/Repeat password inputs: both currently bind to the same draft field. Add an independent repeatPassword field, proper labels, and matching validation; do not transmit the repeat field to Auth.
- Return structured success, field errors, general errors, and explicit partial-operation outcomes. Frontend duplicate checks are advisory; database/Auth constraints are authoritative.

### 2. Implement authorized reads

- Build a safe manager-only read RPC/projection joining public USER to Auth email through auth_id, deriving username without exposing auth.users or its credential columns. Check active IT/Executive authorization inside the database entry point as well as the server action. Restrict function grants and search_path.
- Support case-insensitive name/username search, role/status filters, and bounded pagination in the database. Do not fetch every Auth account through the Admin list API or filter only a loaded page.
- Use immutable business ID ordering and a matching next-page cursor. Reset the cursor when query/filters change. Integrate the existing cursor-list controller if its contract fits; expose an explicit load-more interaction.
- Fetch selected profiles by business ID independently of the current page. Treat a missing Auth identity/email as an integrity error rather than inventing a username.
- Debounce search and discard stale responses. Keep selection and drafts stable while list requests refresh.

### 3. Persist account creation

- Recheck the actor on every request before creating a privileged Auth client.
- Validate the submitted business ID, name, username, password, role, and status. Map username to `<username>@gmail.com` and create an email-confirmed account through Auth Admin without verification mail.
- Finalize the public profile with the returned auth_id and a `USER_CREATED` log in one database transaction. Record the verified actor and safe identifiers; never log passwords.
- If profile creation fails, reconcile its actual commit state before compensating. Remove only the newly created orphaned Auth account; never delete an account whose profile committed but whose response was lost. Report cleanup failure for controlled recovery.
- Prevent double submission and handle duplicate Auth email/business ID errors. Reconcile retries using the business ID and Auth mapping instead of blindly creating or deleting accounts.
- Only close/reset the form after confirmed success. Refresh the list, select the created user, and retain the existing create-success filter reset behavior.

### 4. Persist edits and status changes

- Resolve the target's auth_id on the server; ignore attempts to change either identity. Update Auth email/password through Auth Admin and public name/role/status through an authorized transactional database operation.
- Compare the original profile values when saving to reject stale edits instead of silently overwriting another administrator's profile changes. Serialize profile/status mutations with row locks inside the database operation.
- Auth and PostgreSQL changes cannot form one transaction. Track which stages succeeded, reconcile ambiguous responses, and return accurate partial results. Never report a full save when one stage failed or pretend that a password change can be rolled back. Reload authoritative values and let the user retry the remaining work.
- Record committed public-profile changes with `USER_UPDATED`; a transition to INACTIVE also records `USER_DISABLED`. Reactivation uses `USER_UPDATED`. Credential-only success records a safe `USER_UPDATED` event, excluding credential values.
- Make activation/deactivation a server operation with an explicit intended status, not a blind toggle that retries could reverse. Preserve bundle memberships on deactivation.
- Refresh App Shell/session presentation after edits affecting the signed-in actor. Self-demotion or deactivation must immediately follow the resulting route/access rules. Preserve at least one active IT/Executive account: disabling, demoting, or deleting the last active manager is rejected by the database, including concurrent changes.

### 5. Connect the existing provider and UI

- Remove only the Users provider's inline sample users. Keep role/status constants and the existing list/profile/form components.
- Change save/status actions to asynchronous operations and pass the password input to the mutation instead of discarding it as the current form does.
- Add initial loading, load-more, retryable read errors, no-results, field errors, and mutation pending states. Disable duplicate submissions and conflicting actions while a mutation is pending.
- Keep drafts after failed saves and across resizing. Clear passwords when a form is closed, cancelled, switched, or successfully saved; do not persist drafts to browser storage.
- Preserve the current responsive grids, xs Select filters, list-item spacing, password visibility behavior, and immutable edit ID field.

## Database changes

Add versioned SQL for the safe reads and transactional profile/log operations. Keep Auth administration on the trusted server. Do not grant clients direct role/status or credential mutation privileges, or broaden TL/Agent access to support the management UI.

Follow the established migration category convention and inspect current history before assigning versions. If the initial schema is already shared, append higher versions with category descriptions rather than renumbering applied migrations. Regenerate database TypeScript types after SQL changes.

## Verification

- IT/Executive can create an account, reload its persisted profile, and sign in with its username/password.
- Name, username, password, role, status, and reactivation changes persist with correct session/access behavior. An empty edit password leaves the credential unchanged.
- Search/filter/pagination use the whole dataset, preserve safe selection, and ignore stale responses.
- Duplicate IDs/usernames, invalid enums, mismatched repeat passwords, immutable-ID tampering, and stale edits fail clearly.
- Anonymous/TL/Agent/inactive requests and forged actor/target inputs cannot bypass administrative authorization; existing Me self-profile permissions remain intact.
- Failed Auth/profile stages, lost responses, cleanup failure, and retries produce accurate outcomes without deleting valid accounts or leaking credentials.
- Relevant system logs commit with public changes and remain free of secrets.
- Responsive resizing preserves drafts; failures retain input; successful operations clear credentials and show authoritative saved values.

Use temporary local Auth/profile fixtures with cleanup. Run targeted database, browser, type, lint, and production-build checks. Existing deployment tests with stale UI expectations are a separate maintenance concern.

## Completion criteria

Users listing, search, filtering, account creation, editing, and activation changes use real backend data with server authorization, safe read projections, meaningful error handling, and audit logs. No centralized frontend record store or changes to other features' persistence are required.

## Implementation status

Implemented in the Users provider, feature-local server actions, and individual Users RPC migrations 802–806, with provisioning RPCs in 800–801 and the private manager-check helper in migration 550. The password inputs now use separate draft fields and shared validation constants. Search/filter/pagination run in the database; usernames remain derived from Auth email. Create retries use Auth operation metadata, and partial credential failures preserve the form with an explicit error.

Local SQL tests cover pagination, filters, manager access, stale writes, provisioning recovery, and idempotent audit events. Desktop/touch browser tests cover account creation, login, persisted edits, password matching, credential changes, partial-save retry, and activation changes. External-service outages and cleanup failure still require operational review; the UI reports uncertainty rather than promising cross-service atomicity.
