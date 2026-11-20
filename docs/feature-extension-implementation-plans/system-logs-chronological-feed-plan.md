# System Logs Chronological Feed Plan

Status — Implemented.

Replace the System Logs management-style split view with a plain chronological feed. Each feed item presents the event time and interpreted English summary; selecting an item opens the existing read-only details in a large modal. Keep the current provider, authorization, querying, interpretation, filtering, pagination, and CSV export behavior intact.

## Goals

- Present system activity as a simple chronological feed rather than a management workspace.
- Make the interpreted summary the primary content of every feed item.
- Remove the persistent details pane and open details only when a feed item is selected.
- Keep search, event filtering, sorting, and export readily available in a compact toolbar.
- Preserve independent list and detail loading so selecting an event does not depend on the currently loaded page.
- Provide an accessible layout that remains readable and operable on desktop and mobile.

## Non-goals

- Do not change the system-log database schema, audit triggers, RLS, RPCs, or metadata contract.
- Do not change the interpretation or CSV export contracts except where the feed consumes their existing output.
- Do not introduce editing or deletion of system logs.
- Do not add a new application-wide state store or move state outside the System Logs feature.
- Do not modify the shared management layout components used by other features.
- Do not add grouping, timeline ornamentation, date buckets, live streaming, or URL-backed selection in this iteration.

## Approved experience

The application shell remains responsible for the page title. The feature content must not repeat the **System logs** heading or add the **Recorded system activity** subtitle.

The page body contains one centered feed region:

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Search logs…                         Event type  Sort  [ Export ]    │
├─────────────────────────────────────────────────────────────────────┤
│  8:19 PM   Bundle “AG-PC07” was updated by the deployment…      ›   │
│  Nov 20    Bundle Updated                                           │
├─────────────────────────────────────────────────────────────────────┤
│  8:18 PM   Device M-0001 was borrowed from Unassigned…          ›   │
│  Nov 20    Borrow Created                                           │
└─────────────────────────────────────────────────────────────────────┘
                         [ Load more ]
```

The visual treatment is intentionally restrained:

- no `ManagementContainer`, management panel, permanent right pane, item cards, or icon tiles;
- transparent rows separated by subtle horizontal rules;
- a light hover treatment and clearly visible keyboard focus treatment;
- the summary is the dominant row text, with event type and date/time as muted supporting information;
- a trailing chevron indicates that the row opens details, without implying navigation to another route.

## Layout and responsive behavior

### Desktop

- Constrain the feed to a readable centered width using the project's existing page spacing and width utilities.
- At `lg` and wider, keep Search, event filter, sort, and Export on one toolbar row.
- Below `lg`, keep Search and Export on the first row and place the filters in the compact management-list row below.
- Use the shared extra-small Select treatment in the compact row below `lg`; promote the selects to the standard control height when they join the single `lg` toolbar row.
- Let the search field consume remaining horizontal space; keep selects and Export at their intrinsic sizes.
- Render each event as a single full-width button with three regions:
  - a fixed-width time block containing local time and abbreviated date;
  - a flexible content block containing the interpreted summary and muted event-type label;
  - a compact trailing chevron.
- Allow summaries to wrap naturally. Do not truncate information that is needed to distinguish an event.

### Mobile

- Keep search and Export on the first toolbar row, with search taking the available width.
- Wrap the event filter and sort controls onto the next row and allow them to grow evenly.
- Reorder each feed item so the summary appears first, followed by event type and date/time metadata.
- Preserve a minimum 44-pixel interactive height for rows and controls.
- Use the large floating dialog at nearly the full viewport size; its existing maximum-height and scrolling behavior must keep the close control and content usable.

## Toolbar behavior

The toolbar remains driven by `SystemLogsProvider` state:

- **Search** keeps the existing debounced query behavior and supported fields. Change only its visible placeholder to concise feed-oriented copy such as `Search logs`.
- **Event type** continues to use the feature-local supported event constants rather than deriving values from loaded results.
- **Sort** continues to switch between newest-first and oldest-first order.
- **Export** remains on the same visual row as Search and uses the existing export dialog and active search/type/sort inputs.
- Changing a filter or sort resets the list pagination through the existing list hook behavior.

The toolbar does not receive a separate section heading or subtitle. Accessible labels must still identify every control even when their visible labels are compact.

## Feed item content

Each loaded `SystemLog` is interpreted with the existing feature-local `interpretSystemLog` function. The feed must render `interpretSystemLog(log).summary`; it must not fall back to the generic event title as its primary text when a readable summary is available.

Supporting content consists of:

- the event timestamp formatted in `Asia/Manila` as separate time and date values;
- the existing human-readable event-type label;
- a chevron that is hidden from assistive technology.

Add focused date-formatting helpers in `src/features/system-logs/lib/format.ts` rather than splitting or reparsing a combined localized date string. The helpers should share the feature's timezone and locale rules with the existing detail and export presentation.

Use semantic list markup: a `<ul>` containing `<li>` elements, with one full-row `<button type="button">` per event. The button's accessible name should combine enough summary, event type, and timestamp context to distinguish it from adjacent events.

## Detail modal

Selecting a feed item sets the existing selected system-log ID and opens an `AppDialog` with the `floating-large` variant.

The modal contains:

- title: **System log details**;
- description: **Recorded events are read-only.**;
- the current detail presentation: system-log ID, event type, created time, interpreted summary, supporting details, actor, source, and collapsed technical metadata.

The detail view continues to load through the independent detail hook. While loading, show the existing `Loading` state inside the modal rather than blocking or replacing the feed. A failed or unavailable detail retains the current Toast behavior and closes invalid selection according to the provider contract.

Closing through the close button, Escape, or dialog overlay must call the provider's existing `close` action and clear selection. The dialog primitive should restore focus to the feed item that opened it. No selected-row styling is required after the dialog closes.

## State and data flow

No new persistence layer is required.

```text
SystemLogsProvider
  ├─ filters/sort ──> list hook ──> chronological feed
  ├─ selected ID ───> detail hook ─> details modal
  ├─ export inputs ────────────────> existing export dialog/API
  └─ toast state ─────────────────> shared Toast
```

Preserve these existing behaviors:

- initial list loading, pagination, empty state, clear-filters action, loaded-count text, and Load more control;
- selection by durable log ID rather than list position;
- detail access independent of the loaded page;
- list and selected-detail refresh when the window regains focus;
- manager-only page, action, export, RPC, and RLS enforcement;
- current error notifications and stale-request protection.

The list remains a feed ordered by the active sort option. “Chronological feed” describes the presentation and does not force newest-first when the user explicitly selects oldest-first.

## Component decomposition

Rename components whose current names describe the management-panel presentation:

| Current | Planned | Responsibility |
| --- | --- | --- |
| `system-logs-management.tsx` / `SystemLogsManagement` | `system-logs-workspace.tsx` / `SystemLogsWorkspace` | Mount the feed, detail modal, and Toast within the feature page. |
| `system-logs-list.tsx` / `SystemLogsList` | `system-logs-feed.tsx` / `SystemLogsFeed` | Render the toolbar, feed states, event rows, pagination, and loaded count. |
| `system-log-profile.tsx` / `SystemLogProfile` | `modal-system-log-details.tsx` / `ModalSystemLogDetails` | Own the detail dialog and render the selected event's read-only interpreted and technical details. |

Keep these ownership boundaries:

- `SystemLogsProvider` remains the owner of filters, selection, list/detail requests, and notifications.
- `SystemLogsWorkspace` consumes the provider and mounts the feature surfaces; it does not duplicate provider state locally.
- `SystemLogsFeed` consumes feature state through `useSystemLogs`; avoid threading workspace actions through page props.
- `ModalSystemLogDetails` owns detail-dialog behavior and reads the selection and selected detail from the feature context.
- `SystemLogsExportDialog` remains an independent operation with its own draft date range and submission state.
- Shared UI primitives remain independent of the System Logs context.

The system-logs page should update its import to `SystemLogsWorkspace`. Delete the superseded feature component files only after all imports are migrated. Do not change `ManagementContainer` itself.

## UI primitives and styling

Reuse the existing primitives and utilities wherever their responsibilities match:

- `AppDialog` for details;
- `Input`, `Select`, and `Button` for the toolbar;
- `Loading`, `LoadMoreButton`, and `Toast` for asynchronous states and notifications;
- the project's existing typography, spacing, border, background, focus, and responsive utility classes.

The feed item itself should be directly composed with semantic HTML and utility classes. Do not add a shared wrapper solely to reproduce the previous `ListItemSmall` card treatment.

## Accessibility and interaction requirements

- Every event row is reachable and activatable with keyboard controls.
- Focus indicators remain visible against both default and hover backgrounds.
- The dialog has a programmatic title and description and traps focus through the existing dialog primitive.
- Escape and the visible close action dismiss the dialog.
- Decorative icons are `aria-hidden`.
- Search, event filter, sort, and Export retain clear accessible names.
- Loading, empty, error, and pagination states remain understandable without relying on color alone.
- Long summaries, long names, and identifiers wrap without overlapping the timestamp or chevron.
- Feed content remains readable at browser zoom and narrow mobile widths.

## Empty, loading, and error states

- **Initial loading:** show the existing loading presentation in the feed region below the toolbar.
- **No logs exist:** display a plain empty state explaining that no system logs are available.
- **Filters have no matches:** retain the clear-filters action and distinguish this state from an empty audit history.
- **Pagination loading:** retain the Load more pending state without hiding already loaded events.
- **List failure:** continue to report through Toast and preserve recoverable list state.
- **Detail loading:** open the dialog immediately and load its contents independently.
- **Detail failure or deleted/unavailable ID:** report through Toast and clear the invalid selection using existing provider behavior.

## Files expected to change

- `src/components/ui/app-dialog.tsx` — expose the existing open-autofocus hook so controlled dialogs can restore focus to their invoking control.
- `src/app/(autheticated)/system-logs/page.tsx` — mount the renamed workspace component.
- `src/features/system-logs/components/system-logs-workspace.tsx` — mount the feed, detail modal, and Toast.
- `src/features/system-logs/components/system-logs-feed.tsx` — implement toolbar and chronological feed.
- `src/features/system-logs/components/modal-system-log-details.tsx` — own the large detail dialog and its read-only detail rendering.
- `src/features/system-logs/lib/format.ts` — add separate feed date/time formatters.
- `src/features/system-logs/README.md` — describe feed-and-modal composition instead of management list/panel composition.

The old management, list, and profile component paths are removed after their replacements are wired. Provider, hooks, actions, contracts, interpreter, export route, SQL, and shared management components should not require behavior changes.

## Implementation sequence

1. Add separate Manila time and abbreviated-date formatting helpers with stable locale output.
2. Rename the read-only detail component without changing its interpretation or technical-metadata behavior.
3. Replace the list component with `SystemLogsFeed`, rendering interpreted summaries in semantic clickable rows.
4. Build `SystemLogsWorkspace` with the feed, large `AppDialog`, selected-detail loading, and Toast.
5. Update the route import and remove the superseded management-presentation components.
6. Update the feature README to document the final composition and data flow.
7. Run static checks and manually verify responsive and keyboard interactions.

## Verification

### Automated checks

- Run the repository's focused lint command for every changed TypeScript/TSX file.
- Run the TypeScript check.
- Run the production build to catch Next.js client/server and route-boundary issues.
- Run `git diff --check` to catch whitespace errors.

### Manual desktop checks

- The application shell is the only place displaying the page title.
- At `lg` and wider, Search, filters, sort, and Export share one row; below `lg`, the compact filters remain aligned beneath Search and Export.
- Rows show Manila time/date, interpreted summary, event type, and chevron.
- Clicking or keyboard-activating different rows opens the correct independent detail.
- The dialog closes through its close control, Escape, and overlay; focus returns to the triggering row.
- Technical metadata remains collapsed by default.
- Search, event filtering, both sort orders, export, Load more, clear filters, and focus refresh continue to work.

### Manual mobile checks

- Search and Export remain usable on the first toolbar row, with selects wrapped below.
- Summary-first feed rows do not overflow with long content.
- Every control and feed row has an adequate touch target.
- The dialog is nearly full-screen, scrolls internally, and keeps its close control accessible.
- Closing the dialog returns the user to the same feed position.

## Acceptance criteria

- The System Logs feature no longer imports or renders `ManagementContainer`.
- No duplicate **System logs** heading or **Recorded system activity** subtitle appears in feature content.
- Search and Export appear on the same toolbar row at desktop width.
- The primary list is a plain chronological feed, not a collection of management cards.
- Every row displays the interpreted English summary and a Manila timestamp.
- Selecting a row opens the existing read-only details in a large modal; there is no permanent right pane.
- Filters, sorting, pagination, export, focus refresh, loading, empty, and error states retain their behavior.
- The layout is keyboard accessible and responsive at supported desktop and mobile sizes.
- No backend, SQL, authorization, audit metadata, or export-contract changes are introduced.
