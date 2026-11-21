# Authentication and Authorization Plan

Step 2 of the [backend implementation plan](backend-implementation-plan.md). Connect real sessions and enforce the agreed page access before integrating feature CRUD.

## Confirmed access

Only active users with a valid Auth session and a matching public profile can access protected pages.

| Page | IT / Executive | TL / Agent |
| --- | --- | --- |
| `/dashboard` | Allowed | Allowed |
| `/me` | Allowed | Allowed |
| `/users` | Allowed | Denied |
| `/devices` | Allowed | Denied |
| `/bundles` | Allowed | Denied |
| `/deployment` | Allowed | Denied |
| `/system-logs` | Allowed | Denied |

IT and Executive can perform all existing management actions: create/edit users and roles/status, manage devices, manage bundles and their memberships, manage deployments, and read system logs. Existing deletion actions follow the database contract; system logs remain append-only.

Every active user can update their own picture, name, username, and password. User ID, role, and status remain read-only on My Profile. TL and Agent receive no management permissions through their self-profile access.

## Scope and remaining decisions

Dashboard feature integration was deferred during this authentication step. [BP09](BP09-dashboard-integration-plan.md) now implements separate administrative and user dashboards: manager-only available inventory and session-scoped, read-only linked bundles/devices/deployment for TL/Agent. Dashboard page access alone does not grant raw inventory or management-table access.

Username remains the local part of Auth email. Use the existing My Profile syntax consistently: lowercase letters/digits separated by single dots or underscores; login trims and lowercases input.

## Implementation sequence

1. **Supabase clients and configuration.** Add browser and cookie-aware server clients with public configuration, plus a separate server-only privileged client for approved administrative work. Read the installed Next.js guides and current Supabase SSR documentation before implementation. Never expose secret/service credentials through client modules or public environment variables.
2. **Login and logout.** Connect the existing `/` login page to password authentication. Accept a username, normalize/validate it, and map it to `<username>@gmail.com` on the server. Show pending and generic credential errors. Successful login goes to Dashboard. Replace the navigation logout link with actual sign-out and redirect to `/`; a failed sign-out must not be presented as successful. No public signup or email-verification workflow is introduced.
3. **Current actor resolution.** Verify session identity server-side, then load USER through `auth_id`. Resolve business ID, name, role, status, and picture reference from trusted data. Reject missing or inactive profiles. Use request-scoped resolution; do not globally cache one user's identity or rely on client state/user-editable metadata for authorization.
4. **Session lifecycle and route guards.** Use the supported Next.js/Supabase SSR mechanism to refresh cookies. Redirect logged-out requests to `/`; redirect authenticated users denied a page to `/dashboard`. Missing/inactive profiles return to login with an access message and without a redirect loop. Guard restricted pages and nested routes on the server; a shared layout or navigation check alone is insufficient. APIs/actions return appropriate authorization failures rather than relying on page redirects.
5. **App Shell integration.** Keep authentication/current-actor context within App Shell as planned. Hydrate its client context from the server-resolved actor and filter navigation using shared access definitions. Use it for presentation; server guards remain authoritative. Avoid a global provider for feature records.
6. **Backend authorization and RLS.** Apply the confirmed action matrix to server operations, database functions, and storage access. Resolve active status and role from the current public profile so changes affect subsequent requests even if a JWT remains unexpired. Preserve self-read RLS and add only approved data access through new forward migrations. Existing service-only bundle/deployment RPCs still require explicit server authorization and a server-derived actor; never expose an unrestricted RPC proxy.
7. **My Profile identity.** Replace its hardcoded actor with the authenticated user and Auth-derived username. Connect approved profile/password changes in the Me integration step; do not claim mock save operations persist to the backend. Keep other feature-local fixtures until their scheduled integration.
8. **Verification and documentation.** Add meaningful session/permission tests, document environment setup and initial administrator provisioning, and update feature documentation to reflect real session ownership.

## Data access boundaries

- TL/Agent Dashboard reads are limited to the session-scoped projection approved in [BP09](BP09-dashboard-integration-plan.md); no raw inventory/management-table policies or mutation grants are added.
- My Profile operations derive their target from the verified session; a submitted user ID must not enable changes to another account or privileged fields.
- Administrative account creation runs server-side, checks active IT/Executive authorization, and uses the admin-entered business ID plus generated Auth UUID. Preserve the Auth/profile failure cleanup contract.
- A role/status change must be checked on subsequent protected requests. Client navigation may refresh for usability, but stale navigation cannot grant access.
- Avoid account enumeration in login errors and never log credentials or session tokens. Auth/storage operations retain explicit recovery handling where a database transaction cannot cover them.

## Verification matrix

- Logged-out users cannot open any protected page directly.
- IT/Executive can open all listed pages; TL/Agent can open only Dashboard and My Profile, including nested-route checks.
- Tampering with client context or submitting direct actions/RPC requests does not bypass authorization.
- Missing profiles, inactive accounts, and changed roles are rejected or restricted on the next protected request.
- Login works with username mapping; invalid credentials, expired sessions, refresh, and logout behave correctly.
- My Profile shows the signed-in identity without cross-user data leakage.
- Database/API permissions match the confirmed management and self-profile actions, including negative tests. Dashboard data integration remains outside this step.
- Existing independent feature providers and responsive forms remain usable.

## Completion criteria

Real login/logout, verified current actor, role-aware navigation, server-enforced page access, tested session lifecycle, and approved access policies. Document pending feature mutations explicitly; page authentication does not complete the later users/devices/bundles integration steps.

## Implementation status

Login/logout, cookie refresh, request-scoped actor resolution, per-page guards, navigation filtering, authenticated My Profile identity, and approved access policies are implemented. See [setup and validation](authentication-setup.md). Feature CRUD, real profile/password saves, and dashboard data integration remain in their scheduled steps. Cached-session expiry/refresh is tested; actual JWT-expiry timing remains a future integration check.
