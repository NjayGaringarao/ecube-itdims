# Sticker Printing Implementation Plan

Status — Implemented on 2026-11-22. Physical printer/ruler calibration remains an operator release check.

Add a shared sticker-printing workflow for active IT and Executive users. Devices and Bundles provide selection entry points, while a dedicated Sticker Printing feature owns the persistent queue, A4 sheet composition, printer-tab lifecycle, and queue management.

This is a feature extension. It does not belong to either existing management feature even though both integrate with it.

## Approved product decisions

- The print queue is shared by active IT and Executive users.
- Devices can be queued directly from the Devices list or in bulk by selecting bundles in the Bundle list. A selected bundle contributes only its officially assigned devices.
- Long press may enter selection mode, but a visible selection action remains available for mouse and keyboard users.
- During selection mode, the normal item icon becomes an empty or checked selection box.
- A floating selection control appears at the bottom of the relevant list with a translucent background and backdrop blur.
- The dedicated Sticker Printing page uses the plain sticky-header/feed structure established by System Logs, not the Devices/Bundles management-panel layout.
- Queued stickers render in a responsive grid using the established `ListItem` presentation, with a separate `X` removal button in each item's annotation area.
- Sticker stock is a continuous A4 adhesive sheet. Operators cut stickers manually using the printed border lines.
- Surface stickers are **30 mm × 10 mm**.
- Wire stickers are **65 mm × 10 mm**.
- Surface stickers apply to Machine, Keyboard, PSU, Router, Switch, Network Cabinet, Firewall, Load Balancer, and Chair.
- Wire stickers apply to Mouse, Headset, and Webcam.
- Sticker user labels use the first word from each assigned user's name, such as `Nino and Ashley`.
- Temporary borrowing does not change permanent sticker identity. Stickers use official bundle allocation and official bundle membership.
- Successful print confirmation creates one permanent `STICKER_BATCH_PRINTED` System Log event for the complete batch. Queue staging actions are not audited.

## Goals

- Let an administrator immediately queue devices whose sticker is missing, damaged, or outdated after an allocation change.
- Let an administrator queue all officially allocated devices from one or more selected bundles.
- Accumulate selections from multiple pages and administrators into one shared queue.
- Make it quick to verify whether a particular device, bundle, or user is already represented in the queue.
- Deduplicate devices in the queue so repeated selection does not silently create duplicate stickers.
- Separate surface and wire sticker rows with a 3 mm horizontal band when they share an A4 sheet.
- Preserve exact physical dimensions when printed at 100% scale.
- Make printing recoverable: opening or cancelling the browser print dialog must not automatically remove queue items.
- Keep feature data, actions, state, and drafts inside the Sticker Printing feature.

## Non-goals

- Do not send jobs directly to a printer or bypass the browser print dialog.
- Do not detect printer success automatically; browsers do not provide a trustworthy completion result.
- Do not generate PDF files in the first implementation.
- Do not add a separate print-history page or print-history tables in the first implementation. Completed batches are represented by their System Log audit event.
- Do not print temporary borrower or receiving-bundle information.
- Do not introduce application-wide selection state or a global frontend store.
- Do not make Devices or Bundles own the shared queue.
- Do not include the transient queue in application backup and restore reconstruction data.

## Feature ownership and data flow

Create `src/features/sticker-printing/` as the owner of queue reads, mutations, label projection, print layout, printer-tab handoff, and printable components.

```text
Devices list device selection ───────────────┐
                                             │
Bundle list bundle selection ───────────────┼─> expand official device IDs ─> queue
                                             │
                                             v
                                  Shared print candidate list
                                             │
                                  select items and copies
                                             │
                                             v
                              A4 document in a new printer tab
                                             │
                           automatic browser print dialog
                                             │
                         keep queued or confirm printed removal
```

The Devices and Bundles providers retain only their own temporary selection-mode state. Devices submits selected device IDs directly. Bundles expands selected bundle IDs into their currently loaded official device IDs and submits those device IDs. Neither provider imports the Sticker Printing provider or persists queue state itself.

Reusable pointer-selection behavior and the floating selection control may live in a shared location because both integrations need them. Shared components accept data and callbacks and must not import Devices, Bundles, or Sticker Printing contexts.

## Sticker identity and content rules

The database remains the source of truth for all printed identity. Queue rows store device references and copy counts, not duplicated bundle names or user names.

Resolve label content when preparing a print batch:

- **Device ID:** current `device.id`.
- **Device type/icon:** current official device type and the existing shared device icon mapping.
- **Bundle label:** current official bundle name from `device.bundle_id`.
- **User label:** first word of each current official bundle member's trimmed name.
- **Unallocated device:** use `UNASSIGNED` as the bundle label and omit the user line.
- **Active borrow:** ignore its receiving bundle and receiving members; use the device's official allocation.
- **Status:** show Inventory, For Disposal, or Disposed as a queue warning, but do not include status on the physical sticker.

Order bundle members deterministically by user ID before building the printed user label. Format names as follows:

- One member: `Nino Jr Garingarao` (Full Name)
- Two members: `Nino and Ashley`
- Three or more: `Nino, Ashley, and Carlo`

Use fixed print font sizes. Warn about unusually long text in the queue and item modal before printing.

### Surface template

Physical size: **30 mm × 10 mm**, including its cutting border.

Use a compact two-part layout based on the approved mockup:

```text
┌──────────┬───────────────────┐
│ icon     │ BUNDLE NAME       │
│ device ID│ Full/First names  │
└──────────┴───────────────────┘
```

If there is one user for the bundle, display full name. if there is multiple, just the first word of their name

Supported types:

- Machine
- Keyboard
- PSU
- Router
- Switch
- Network Cabinet
- Firewall
- Load Balancer
- Chair

### Wire template

Physical size: **65 mm × 10 mm**, including its cutting border.

Use the repeated cable-wrap layout from the approved mockup:

```text
┌────────────────┬────────┬─────┬────────┬────────────────┐
│ bundle + users │ icon + │     │ icon + │ bundle + users │
│                │ ID     │     │ ID     │                │
└────────────────┴────────┴─────┴────────┴────────────────┘
```

Leave a blank 5 mm strip between the two device panels for the cable wrap. Both visible cable sides retain the bundle and device identity after application.

Supported types:

- Mouse
- Headset
- Webcam

## Shared queue database design

Add one public queue table owned by the Sticker Printing feature. Proposed fields:

| Field | Contract |
| --- | --- |
| `device_id` | Primary key and foreign key to `device.id`; one pending row per device |
| `copies` | Required small integer, default `1`, proposed range `1` through `10` |
| `added_by` | Required user ID of the verified actor |
| `created_at` | Required timestamp |
| `updated_at` | Required timestamp for quantity changes |

Use a cascading device foreign key because the queue is a transient draft: deleting a device should remove its pending sticker rather than block deletion. User references follow the project's established user-retention rules.

Queue operations are manager-only and must enforce active IT/Executive authorization in the backend. Direct client table writes remain denied.

### Queue RPC responsibilities

Give each public RPC its own migration and keep internal helpers in `private`:

1. **Read workspace:** return pending devices with live official bundle and member projections, copy counts, and who added each item. The UI derives validation warnings from the labels.
2. **Add devices:** accept a bounded, duplicate-free device-ID array; add missing rows transactionally; leave existing rows unchanged; return added and already-queued counts.
3. **Update copies:** validate the configured range before updating the row.
4. **Remove items:** remove the requested queue rows after verifying the actor.
5. **Prepare a print batch:** read the whole queue with its current label projections and row versions. The server signs the snapshot for the authenticated operator without reserving any rows.
6. **Confirm printed:** verify the signed snapshot, record the batch once, and remove the matching queue rows in one transaction.
7. **Clear candidates:** remove all queued rows after manager authorization and UI confirmation.

Adding the same device concurrently is idempotent because `device_id` is the primary key. The response must distinguish newly added and already queued IDs so the UI can say, for example, `4 added; 2 were already queued.`

The printer tab renders the signed snapshot used by the audit. Queue row versions preserve edits and requeued items when an older batch is confirmed.

Queue additions, quantity changes, manual removals, queue clearing, and print preparation do not create System Log records.

## Sticker batch audit contract

Add `STICKER_BATCH_PRINTED` to the System Log event enum and `sticker-printing` to the supported audit-source interpretation.

Create exactly one event per confirmed batch, not one event per device. The event is written only after the operator chooses **Printed successfully**. This records the human confirmation of the external printer operation; opening or closing the browser print dialog is not sufficient.

The print confirmation RPC writes the event and removes the matching queue rows in one database transaction. An audit failure rolls back the removal.

Use the print batch ID as the operation identifier and build metadata from the verified actor and signed label snapshot:

```json
{
  "batch_id": "00000000-0000-0000-0000-000000000000",
  "operation_id": "00000000-0000-0000-0000-000000000000",
  "actor_id": "2026-11-0001",
  "actor_name": "Administrator",
  "source": "sticker-printing",
  "device_count": 42,
  "sticker_count": 46,
  "surface_count": 30,
  "wire_count": 16,
  "items": [
    {
      "device_id": "M-0001",
      "device_type": "MACHINE",
      "template": "SURFACE",
      "copies": 1,
      "bundle_name": "IT-PC01",
      "user_label": "Nino and Ashley"
    }
  ]
}
```

For an unallocated device, store `bundle_name` as `UNASSIGNED` and `user_label` as null. Bound the number of devices and copies in each print batch.

The shared System Log interpreter, detail modal, search/filter constants, and CSV export must recognize the event. The primary English output is:

> Administrator (2026-11-0001) printed 46 sticker copies for 42 devices.

Supporting details show Surface/Wire totals and the batch ID. Device-level snapshot items remain available in the event details/technical metadata without producing dozens of separate audit rows.

## Single print candidate list entry point

Implemented. The **Add item** tile in Sticker Printing is the sole entry point for queueing stickers. This follow-up replaces the original Devices and Bundles selection integrations, floating selection control, and related acceptance criteria below.

1. In the Devices and Bundles lists, remove sticker-selection mode, checkbox icons, and the floating toolbar. Restore each row’s standard icon and click behavior so it opens the same details panel or modal as before.
2. Remove sticker-only state, handlers, Escape listeners, and queue-action imports from both feature providers and contexts. Keep the selected record used by each management workspace.
3. Remove the shared floating selection bar and long-press hook once there are no remaining callers. Remove long-press wiring from `ListItemSmall` and keep its pressed and selected states for the shared inventory picker.
4. Keep queue additions in Sticker Printing. The picker supports multiple selections across the Devices and Bundles tabs, submits on **Add**, expands bundles to official devices, and deduplicates overlaps. **Cancel** discards the picker selection.

Verification:

- A click or tap opens the usual item details in Devices and Bundles. A long press no longer enters sticker-selection mode.
- Search, filters, pagination, Create, and export keep working on both management pages.
- **Add item** works with empty and populated queues. Select one device and one bundle across the tabs and verify that overlapping devices are queued once.
- Run TypeScript, lint, and the production build. This is a frontend change.

## Original Devices integration

Add local bulk-selection state to the Devices provider without changing its existing single-device detail selection or drafts.

### Entering selection mode

- Long-press a device row for **500 ms** to enter selection mode and select that row immediately.
- Add a visible **Select** action near the existing filters/export controls.
- Cancel a pending long press when pointer movement exceeds approximately **8 px**, scrolling begins, the pointer is cancelled, or it is released before the threshold.
- Suppress the normal row click after a completed long press so the detail pane does not open accidentally.
- Support touch, pen, and mouse pointer events.
- Keyboard users enter mode through the visible action and toggle focused selection boxes with Space.

### Behavior while selecting

- Replace each normal device icon with an accessible empty or checked selection box.
- A normal row click toggles selection instead of opening details.
- `Escape`, **Cancel**, or a successful queue addition exits selection mode and clears selection.
- Loading more records preserves selection.
- Changing search or filter values exits selection mode and clears hidden selections to avoid ambiguous counts.
- **Select loaded** selects only currently loaded, filtered rows; it must not imply selection of unloaded server results.

## Bundles integration

Apply selection mode to bundle rows in the Bundle list. Bundle details remains a read/edit surface and does not contain sticker-selection controls.

- Long-pressing a bundle row enters selection mode and selects that bundle immediately.
- Add a visible **Select bundles** action beside the Bundle list filters and export action.
- Replace bundle icons with accessible empty or checked selection boxes while mode is active.
- A normal bundle-row click toggles selection while selection mode is active; outside selection mode it retains normal detail behavior.
- **Select loaded bundles** selects only the currently loaded and filtered bundle rows.
- Queue submission expands selected bundles into `bundle.devices`, deduplicates their device IDs, and submits only those official devices.
- `bundle.borrowedIn` never contributes devices to the queue.
- Empty selected bundles contribute no devices. If every selected bundle is empty, preserve selection and show a clear message.
- Changing Bundle search or deployment filters exits selection mode and clears hidden selections.

This provides one-action bulk queueing across one or more bundles while keeping temporary borrowing out of permanent sticker identity.

## Floating selection control

Mount the floating control within the list or management pane that owns the active selection:

```text
[ Cancel ]   4 selected   [ Select loaded/all ]   [ Add to queue ]
```

UI contract:

- Use approximately `bg-background/30` with backdrop blur, border, shadow, and sufficient foreground contrast.
- Center it above the bottom edge on large displays.
- Use nearly the available width on small displays and account for the safe-area inset.
- Add bottom padding to the scroll region equal to the control height plus its offset so it never obscures the final item.
- Keep the selected count announced through an appropriate status region.
- Disable actions during queue submission without clearing the selection.
- On success, show added/already-queued counts and exit selection mode.
- On failure or uncertain result, preserve selection and refresh the shared queue before allowing retry.

## Sticker Printing page

Add a manager-only `/sticker-printing` route and a **Sticker printing** navigation entry using an appropriate printer or tags icon.

The page is a plain, scrollable queue workspace rather than a Devices or Bundles management panel. Follow the established System Logs page composition:

- Let the application navigation header provide the page name; do not add a duplicate in-content title/subtitle block.
- Mount one sticky control header at the top of the scrolling workspace.
- Use approximately `bg-background/30` and `backdrop-blur-xs` so queue items remain faintly visible while scrolling behind it.
- Keep search, Clear candidates, and Print on one compact row.
- Keep loading, empty, error, and load-more states in the same scrolling feed rather than introducing a right-side detail pane.
- Mount any item-detail modal at the workspace level, following the System Logs modal pattern. The trigger remains in the grid item, never inside the modal.

### Sticky header controls

Use the System Logs header as the layout reference, adapted to Sticker Printing:

Controls:

- **Search:** match device ID, official bundle name, full assigned-user name, and rendered first-name label. Placeholder: `Search print candidates`.
- **Print:** open a new tab, load the A4 document for the queued stickers, and automatically show the browser print dialog.
- **Clear candidates:** confirm removal of all queued stickers, including items outside the search results.

Search covers the complete shared queue. Results are newest first, with device ID breaking timestamp ties. Show a compact count such as `3 matching · 18 queued`. **Print** uses the full queue.

### Sticker grid

Render queued stickers below the sticky header in a responsive grid rather than a full-width chronological feed:

```text
grid-cols-1 md:grid-cols-2 xl:grid-cols-3
```

Use the existing shared `ListItem` directly for each queue entry. Do not create a Sticker Printing wrapper that only renames `ListItem`.

Map queue data into the item as follows:

- **Icon region:** existing `DeviceIcon` for the device type.
- **Title:** device ID, with the normal device label if useful without obscuring the ID.
- **Subtitle line 1:** official bundle name or `UNASSIGNED`.
- **Subtitle line 2:** rendered first-name label or `No assigned users`.
- **Subtitle line 3:** `Surface` or `Wire`, copy count, and a concise warning when applicable.
- **Main item action:** open a modal containing the resolved queue details, quantity control, warnings, and a visual sticker preview.
- **Annotation:** a compact icon-only `X` button with an accessible label such as `Remove M-0001 from print candidate list`.

The `X` is a sibling annotation action, separate from the main `ListItem` button. Disable it while removal is pending. Show a toast after the backend confirms removal. Clearing the entire queue requires confirmation.

Each device appears once in the grid even when `copies` is greater than one. Display and edit copies through the item details.

### Page states

- Show skeleton/loading feedback without shifting the sticky header.
- Distinguish `The print candidate list is empty` from `No print candidates match your search`.
- The empty queue state links to Devices and Bundles.
- The search-empty state offers **Clear search**.
- Preserve the current search while an item modal opens or a single item is removed.
- Refresh the matching count and total count after every confirmed queue mutation.
- Provide an explicit refresh action or equivalent revalidation path for concurrent administrator changes.

## A4 layout and paper utilization

Render portrait A4 pages at **210 mm × 297 mm**. Use `@page { size: A4 portrait; margin: 0; }` and place an explicit printable inset inside each page so browser defaults cannot silently change sticker dimensions.

### Print settings

- Top, right, bottom, and left inset: **3 mm** each, fixed in the implementation.
- Horizontal and vertical sticker gap: **0 mm**.
- Cutting border: thin solid black line drawn inside the declared sticker dimensions.
- Print scale: **100% / Actual size**.
- Browser headers and footers: disabled.
- Background graphics: enabled only if required by the final icon treatment.

With the fixed 3 mm inset, the usable area is 204 mm × 291 mm. Both templates are 10 mm high, so a page has 29 complete sticker rows. Approximate single-template capacities are:

- Surface only: 6 per row × 29 rows = **174 stickers**.
- Wire only: 3 per row × 29 rows = **87 stickers**.

### Packing algorithm

Because both templates have the same height, use deterministic one-dimensional row packing instead of general two-dimensional bin packing:

1. Expand queue items by their requested copy count.
2. Keep a stable identity order within each template.
3. Pack wire rows first, then start a new row for surface stickers. Leave a 3 mm gap between the two types when they share a sheet.
4. Fill each row with stickers of the current template.
5. Continue on a new A4 sheet when the next row and any required gap will not fit.
6. Never scale a sticker to make it fit; move it to another row or page.

Printable pages contain only sticker content and cutting lines. Confirmation controls appear on screen after the browser dialog closes.

## Print lifecycle

1. The operator chooses **Print** from the queue header, synchronously opening a new printer tab.
2. The backend returns a signed snapshot of the queued items to the new tab.
3. The printer tab builds the deterministic A4 document with the fixed dimensions.
4. After the document renders, the tab automatically calls the built-in browser print dialog.
5. When the print dialog closes, close the printer tab and show the confirmation on the queue page:
   - **Printed successfully:** transactionally write `STICKER_BATCH_PRINTED` and remove the queue rows that still match the snapshot.
   - **Keep in queue:** close the tab and leave the queue intact.
6. Closing the tab leaves the queue ready for the next print attempt.

Do not infer success from `window.print()` or `afterprint`; those signals indicate dialog lifecycle, not physical printer success.

## Responsive and accessibility requirements

- Long press is an accelerator, never the only entry to selection mode.
- Use actual checkbox semantics or an equivalently accessible control, not decorative checked-square icons alone.
- Preserve visible focus and keyboard operation for every selection and queue action.
- Announce selection counts, queue mutation results, validation warnings, and print readiness.
- The floating control must not cover content at mobile, tablet, or desktop widths.
- Bundle device selection must work in the desktop detail panel and the established small-display dialog layout.
- Print output must be independent of screen breakpoint and browser zoom.
- Use high-contrast black line art and text suitable for an inkjet printer.

## Backend and integrity requirements

- Derive the actor from the verified session in server actions and enforce active IT/Executive access again in database RPCs.
- Bound device-ID array sizes and quantity values.
- Serialize queue writes during updates, removals, clearing, and print confirmation.
- Reject missing devices and return per-ID results for already queued devices.
- Read the official bundle relationships when preparing a print batch.
- Verify the server signature against the authenticated operator and the exact batch before confirmation.
- Keep queue operations transactional and retry-safe.
- Exclude passwords, credentials, and unrelated user fields from all queue projections.
- Write one `STICKER_BATCH_PRINTED` event transactionally with confirmed queue removal and never accept client-authored label snapshots or actor attribution.

## SQL organization

The initial schema uses responsibility-specific migration groups. The queue definition, constraints, indexes, trigger, and RPCs live in their original migrations. The Clear candidates RPC has a dedicated migration.

- Add the queue table to the public table definitions.
- Add entity-specific foreign keys and checks in the next appropriate `3xx_constraint_sticker_print_candidate.sql` slot.
- Add queue lookup indexes in the appropriate `4xx` migration.
- Add access grants/RLS in the appropriate `6xx` migration.
- Add any timestamp trigger in a responsibility-specific `7xx` migration.
- Give each public Sticker Printing RPC its own unique `9xx` migration after the current sequence.
- Add `STICKER_BATCH_PRINTED` to the original System Log enum migration and update the existing interpreter/source contracts together.
- Regenerate `src/types/database.ts` after migration replay.

Add a top-of-file responsibility comment to every new RPC or trigger migration. Keep public application RPCs in `public` and internal projection helpers in `private`.

## Maintenance and backup interaction

The print candidate list is transient and outside the backup and restore contract.

## Suggested frontend decomposition

```text
src/features/sticker-printing/
├── actions/
│   ├── add-print-candidates.ts
│   ├── clear-print-candidates.ts
│   ├── confirm-sticker-print.ts
│   ├── prepare-sticker-print.ts
│   ├── load-sticker-printing.ts
│   ├── remove-print-candidates.ts
│   └── update-print-candidate-copies.ts
├── components/
│   ├── sticker-printing-workspace.tsx
│   ├── print-candidate-grid.tsx
│   ├── print-candidate-add-item.tsx
│   ├── modal-print-candidate.tsx
│   ├── sticker-print-document.tsx
│   ├── sticker-a4-page.tsx
│   └── sticker-label.tsx
├── context/
│   ├── sticker-printing-context.ts
│   ├── sticker-printing-provider.tsx
│   └── use-sticker-printing.ts
├── lib/
│   ├── contracts.ts
│   ├── first-name-label.ts
│   ├── pack-stickers.ts
│   ├── print-handoff.ts
│   ├── print-dimensions.ts
│   └── types.ts
└── README.md
```

The exact filenames may change during implementation, but the responsibility boundaries should remain. Avoid wrappers that only rename an existing shared primitive.

## Verification plan

### Database tests

- Active IT and Executive users can read and mutate the shared queue.
- TL, Agent, inactive, anonymous, and direct unauthorized callers are denied.
- Duplicate input IDs and concurrent additions create only one queue row per device.
- Added/already-queued result counts are accurate.
- Invalid quantities and oversized input arrays are rejected.
- Queue deletion after device deletion follows the approved transient cascade behavior.
- Official bundle and member projection ignores active receiving-bundle borrowing.
- Two administrators can prepare the same queued stickers independently.
- Confirmation creates one `STICKER_BATCH_PRINTED` event per batch and removes only queue rows that still match it.
- Audit metadata comes from the verified actor and signed snapshot, including exact template, copies, bundle label, and printed user label.
- Audit failure rolls back queue removal.
- Confirmation rejects modified snapshots and snapshots signed for another actor.

### Unit tests

- First-name extraction handles whitespace, one member, two members, multiple members, repeated first names, and no members.
- Every device enum maps to exactly one approved template.
- Chair maps to Surface.
- Surface dimensions remain exactly 30 mm × 10 mm.
- Wire dimensions remain exactly 65 mm × 10 mm.
- Packing is deterministic and keeps the templates in separate rows within the configured page dimensions.
- Copy expansion, page breaks, empty input, full rows, and boundary-width rows are correct.
- Stickers are never scaled by the packing algorithm.
- Name overflow becomes a warning instead of silent truncation.

### Interaction tests

- Long press enters selection mode and selects the initiating item.
- Short click retains normal detail behavior outside selection mode.
- Scroll, pointer movement, and pointer cancellation do not accidentally enter selection mode.
- Visible Select and keyboard flows work without long press.
- Icons become accessible empty/checked boxes only during selection mode.
- The floating control reports the correct count and never covers the last row.
- Directly selected devices and official devices expanded from selected bundles add to the same shared queue.
- Bundle-list selection queues only official devices; borrowed-in devices are excluded.
- Duplicate additions produce accurate feedback.
- Filter or bundle changes clear the appropriate local selection state.
- Submission failures preserve selection for retry.
- The Sticker Printing workspace uses a sticky System Logs–style header and never renders a management split pane.
- Search verifies matching device, bundle, and user values against the complete shared queue.
- Queue search results stay newest first with a stable device-ID tiebreaker.
- The result statement distinguishes matching rows from total queued rows.
- Queue items render as `ListItem` cards in a responsive one/two/three-column grid.
- Clicking a queue item opens its modal preview; clicking its annotation `X` does not open the modal.
- Confirmed single-item removal preserves the current search and grid position where practical.
- Clear candidates removes every queued sticker after confirmation, including items outside the search results.

### Print verification

- Print-media layout produces A4 portrait pages with no application chrome.
- Browser geometry matches 30 × 10 mm and 65 × 10 mm within a small rendering tolerance.
- Each row contains one template and has no sticker overlap or clipping.
- Cutting borders remain visible in monochrome and color printing.
- Browser zoom and responsive breakpoints do not change physical print dimensions.
- Print cancellation retains queue items.
- Confirmed success removes only matching printed queue entries.
- Confirmed success appears in System Logs with correct batch/device/sticker counts and interpretable English output.
- A physical sticker sheet is measured with a ruler before release to verify the fixed dimensions and 3 mm page inset.

### Repository checks

- Replay the complete migration sequence against a disposable local Supabase stack.
- Run rollback-only Sticker Printing SQL tests.
- Regenerate database types.
- Run unit tests, lint, TypeScript, production build, and relevant browser tests.
- Check the dedicated printer tab and automatic browser dialog at desktop and mobile widths even though print geometry remains fixed.

## Implementation sequence

1. Approve the editable defaults and review points at the end of this document.
2. Add the queue table, constraints, access controls, signed print snapshots, and public RPCs.
3. Add rollback-only database tests and regenerate database types.
4. Implement pure first-name, template-classification, physical-dimension, and packing utilities with unit tests.
5. Implement the Sticker Printing provider, queue page, navigation/access entry, and queue mutations.
6. Build the surface and wire sticker components and fixed A4 print document.
7. Implement print preparation, browser printing, transactional `STICKER_BATCH_PRINTED` creation, confirmed removal, and System Log interpretation/export support.
8. Add the reusable long-press selection behavior and floating selection control.
9. Integrate selection into Devices without changing existing detail/create/edit behavior.
10. Integrate bundle selection into the Bundle list and expand selected bundles into official devices while excluding borrowed-in devices.
11. Keep the transient print queue outside backup and restore behavior.
12. Complete automated checks and physical inkjet/ruler calibration.

## Acceptance criteria

- Active IT and Executive users share one persistent print candidate list.
- A device can be queued directly from Devices or indirectly through its official bundle selected in the Bundle list.
- The dedicated page uses the System Logs–style sticky header with search, Print, and Clear candidates.
- Search makes it possible to verify an item against the complete shared queue and shows matching and total counts.
- Every queued device is shown once in a responsive `ListItem` grid with an annotation-side `X` removal action.
- The `X` removes the queue entry without triggering the item's preview modal.
- Long press enters selection mode, while visible and keyboard-accessible alternatives remain available.
- Item icons become empty/checked selection boxes during selection mode.
- The translucent floating control manages the active selection without hiding list content.
- Duplicate device selection does not create duplicate queue rows.
- Surface, Wire, and Chair classification follow the approved mapping.
- Printed labels use current official bundle and membership data, never temporary borrower data.
- User labels use the first word from each assigned user's name.
- Surface stickers print at 30 × 10 mm and Wire stickers at 65 × 10 mm.
- Surface and wire stickers print at fixed sizes, with a 3 mm horizontal gap between the types on shared sheets.
- Printed cutting lines are usable for manual cutter/scissor trimming.
- Cancelling or closing the print dialog does not remove pending items.
- Successful-print confirmation removes the matching queue entries.
- Every successful confirmation creates exactly one interpretable `STICKER_BATCH_PRINTED` audit event from the trusted printed snapshot.
- Queue staging, manual removal, clearing, and print cancellation do not create audit events.
- Backend permissions, input bounds, and batch verification are enforced independently of the UI.
- The queue remains outside backup reconstruction data and does not block backup.

## Review points before implementation

These values are proposed so the plan is executable, but they remain intentionally easy to edit:

1. **Long-press duration:** proposed 500 ms.
2. **Pointer movement tolerance:** proposed 8 px.
3. **Maximum copies per device:** proposed 10.
4. **Sticker gap:** proposed 0 mm because the printed borders are shared cutting references.
5. **Multi-name minimum font size:** define after rendering the real 30 mm and 65 mm templates.
6. **Post-print confirmation wording:** proposed `Printed successfully` and `Keep in queue`.

