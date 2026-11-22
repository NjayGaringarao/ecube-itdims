# Sticker Printing Implementation Plan

Status — Proposed for review and editing.

Add a shared sticker-printing workflow for active IT and Executive users. Devices and Bundles provide selection entry points, while a dedicated Sticker Printing feature owns the persistent queue, A4 sheet composition, print preview, and queue management.

This is a feature extension. It does not belong to either existing management feature even though both integrate with it.

## Approved product decisions

- The print queue is shared by active IT and Executive users.
- Devices can be queued from the Devices list and from the official device list in Bundle details.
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
- Let an administrator queue some or all officially allocated devices while viewing a bundle.
- Accumulate selections from multiple pages and administrators into one shared queue.
- Make it quick to verify whether a particular device, bundle, or user is already represented in the queue.
- Deduplicate devices in the queue so repeated selection does not silently create duplicate stickers.
- Compose mixed surface and wire stickers efficiently on A4 paper.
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

Create `src/features/sticker-printing/` as the owner of queue reads, mutations, label projection, print layout, preview state, and printable components.

```text
Devices list device selection ───────────────┐
                                             │
Bundle details official-device selection ───┼─> queue device IDs
                                             │
                                             v
                                  Shared sticker queue
                                             │
                                  select items and copies
                                             │
                                             v
                                A4 layout and print preview
                                             │
                                  browser print dialog
                                             │
                         keep queued or confirm printed removal
```

The Devices and Bundles providers retain only their own temporary selection-mode state. They call a Sticker Printing action with selected device IDs. They must not import the Sticker Printing provider or persist queue state themselves.

Reusable pointer-selection behavior and the floating selection control may live in a shared location because both integrations need them. Shared components accept data and callbacks and must not import Devices, Bundles, or Sticker Printing contexts.

## Sticker identity and content rules

The database remains the source of truth for all printed identity. Queue rows store device references and copy counts, not duplicated bundle names or user names.

Resolve label content when preparing the preview:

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

Do not silently truncate names. Scale text only down to an approved minimum size. If the content still does not fit, show an overflow warning in the queue and preview and require operator review before printing that item.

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
│ bundle + users │ icon + │     | icon + │ bundle + users │
│                │ ID     │     | ID     │                │
└────────────────┴────────┴─────┴────────┴────────────────┘
```

The center boundary acts as the wrap/fold reference. Both visible cable sides retain the bundle and device identity after application.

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
| `claim_token` | Nullable UUID identifying a prepared print attempt |
| `claimed_by` | Nullable verified user ID |
| `claimed_at` | Nullable timestamp used to expire abandoned previews |
| `claim_snapshot` | Nullable JSON snapshot of the exact trusted label content and copies prepared for printing |

Use a cascading device foreign key because the queue is a transient draft: deleting a device should remove its pending sticker rather than block deletion. User references follow the project's established user-retention rules.

Queue operations are manager-only and must enforce active IT/Executive authorization in the backend. Direct client table writes remain denied.

### Queue RPC responsibilities

Give each public RPC its own migration and keep internal helpers in `private`:

1. **Read workspace:** return pending devices with live official bundle and member projections, copy counts, who added each item, claim state, and validation warnings.
2. **Add devices:** accept a bounded, duplicate-free device-ID array; add missing rows transactionally; leave existing rows unchanged; return added and already-queued counts.
3. **Update copies:** validate the configured range and reject stale or claimed edits.
4. **Remove items:** remove requested, unclaimed rows after verifying the actor and current claim state.
5. **Claim print items:** atomically claim selected rows for the verified actor and one generated token, reject rows claimed by another active attempt, and return the live label projection used for preview.
6. **Release or finish claim:** release items when printing is cancelled or, after successful-print confirmation, write the batch audit event and remove those items in one transaction.

Use a short stale-claim window so closing a tab or browser cannot lock queue items indefinitely. **Proposed initial duration: 15 minutes.** Expired claims become available during the next workspace read or claim attempt.

Adding the same device concurrently is idempotent because `device_id` is the primary key. The response must distinguish newly added and already queued IDs so the UI can say, for example, `4 added; 2 were already queued.`

`claim_snapshot` is an intentional, temporary duplication of derived data. The claim RPC creates it from trusted database rows and the preview renders that exact snapshot. This prevents a bundle, membership, type, or copy change during the browser print dialog from making the audit describe different content from what was printed. Releasing a claim clears its snapshot; successful completion consumes it while deleting the queue row.

Treat unclaimed queue contents as an operational draft rather than audit history. Queue additions, quantity changes, claims, releases, manual `X` removals, searches, filters, preview openings, and print-dialog cancellations do not create System Log records.

## Sticker batch audit contract

Add `STICKER_BATCH_PRINTED` to the System Log event enum and `sticker-printing` to the supported audit-source interpretation.

Create exactly one event per confirmed batch, not one event per device. The event is written only after the operator chooses **Printed successfully**. This records the human confirmation of the external printer operation; opening or closing the browser print dialog is not sufficient.

The finish-claim RPC must write the event and remove the corresponding claimed queue rows in the same database transaction. If attribution, metadata validation, log creation, claim verification, or queue removal fails, roll back the entire finish operation and leave the items recoverable in the queue.

Use the claim token as the batch/operation identifier and build metadata only from the verified actor and stored trusted claim snapshots:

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

For an unallocated device, store `bundle_name` as `UNASSIGNED` and `user_label` as null. Bound the number of unique devices and copies accepted by one claim so audit metadata remains within an explicit, tested size limit.

The shared System Log interpreter, detail modal, search/filter constants, and CSV export must recognize the event. The primary English output is:

> Administrator (2026-11-0001) printed 46 sticker copies for 42 devices.

Supporting details show Surface/Wire totals and the batch ID. Device-level snapshot items remain available in the event details/technical metadata without producing dozens of separate audit rows.

## Devices integration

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

Keep normal bundle-list selection unchanged. Device sticker selection occurs inside the selected Bundle details so the operator chooses actual devices rather than indirectly selecting bundles.

- Apply long-press selection to `selected.devices`, the officially assigned devices.
- Exclude `selected.borrowedIn` from the selectable set.
- Add a visible **Select devices** action and a **Select all official devices** action.
- Replace official device icons with selection boxes while mode is active.
- If the selected bundle changes, exit device-selection mode and clear its selection.
- Queue addition uses only the selected device IDs; the queue resolves current label data again.

This supports both quick subset reprints and one-action bulk queueing of every official device in a bundle.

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
- Stack controls on small displays and place them on one compact row at `lg` widths where space permits.
- Keep loading, empty, error, and load-more states in the same scrolling feed rather than introducing a right-side detail pane.
- Mount any item-detail modal at the workspace level, following the System Logs modal pattern. The trigger remains in the grid item, never inside the modal.

### Sticky header controls

Use the System Logs header as the layout reference, adapted to Sticker Printing:

```text
Mobile / narrow
┌────────────────────────────────────────────┐
│ Search queued stickers          [ Print ] │
│ [All templates] [All device types] [Sort] │
└────────────────────────────────────────────┘

Large
┌──────────────────────────────────────────────────────────────────────────┐
│ Search queued stickers | Template | Device type | Sort | Prepare print │
└──────────────────────────────────────────────────────────────────────────┘
```

Controls:

- **Search:** match device ID, official bundle name, full assigned-user name, and rendered first-name label. Placeholder: `Search queued stickers`.
- **Template filter:** `All templates`, `Surface`, and `Wire`.
- **Device type filter:** use the complete feature-local device-type constant, not values derived from currently loaded queue rows.
- **Sort:** at minimum `Newest added` and `Device ID`.
- **Prepare print:** open print preparation for unclaimed queue items. Keep its target count visible in the action or its dialog.

Search and filters are primarily verification tools. They must query the complete shared queue through the backend rather than only filtering the currently loaded page. Show a compact result statement such as `3 matching · 18 queued` so an administrator can confirm that an item was added even when other administrators are contributing concurrently.

Filters do not silently change the print scope. **Prepare print** must explicitly offer:

- all unclaimed pending stickers; or
- only the current filtered matches.

The confirmation/preview states the exact device and copy counts before claiming anything. Clearing filters restores the complete queue without mutating it.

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
- **Annotation:** a compact icon-only `X` button with an accessible label such as `Remove M-0001 from sticker queue`.

The `X` is a sibling annotation action, separate from the main `ListItem` button. Clicking it must not open the item modal. Disable it while removal is pending or when the row is actively claimed by another administrator. Because the queue is a recoverable draft, a single-item `X` removal does not require a confirmation dialog; remove only after the backend confirms success and show a concise toast. Bulk clearing, if added, requires explicit confirmation.

Each device appears once in the grid even when `copies` is greater than one. Display and edit copies through the item details rather than duplicating cards. Claimed rows remain visible and identify the administrator holding the active claim; rows claimed by another administrator cannot be edited or removed until released or expired.

### Page states

- Show skeleton/loading feedback without shifting the sticky header.
- Distinguish `The sticker queue is empty` from `No queued stickers match these filters`.
- The empty queue state links to Devices and Bundles.
- The filtered-empty state offers **Clear filters** and does not imply the queue itself is empty.
- Preserve the current search, filters, and sort while an item modal opens or a single item is removed.
- Refresh the matching count and total count after every confirmed queue mutation.
- Provide an explicit refresh action or equivalent revalidation path for concurrent administrator changes.

## A4 layout and paper utilization

Render portrait A4 pages at **210 mm × 297 mm**. Use `@page { size: A4 portrait; margin: 0; }` and place an explicit printable inset inside each page so browser defaults cannot silently change sticker dimensions.

### Proposed calibration defaults

- Top, right, bottom, and left inset: **5 mm** each.
- Horizontal and vertical sticker gap: **0 mm**.
- Cutting border: thin solid black line drawn inside the declared sticker dimensions.
- Print scale: **100% / Actual size**.
- Browser headers and footers: disabled.
- Background graphics: enabled only if required by the final icon treatment.

Expose page insets as print-preview settings because inkjet printable areas vary. Keep these preferences local to the browser/printer rather than in the shared queue. Include a one-page calibration/test-print action.

With the proposed 5 mm inset, the usable area is 200 mm × 287 mm. Both templates are 10 mm high, so a page has 28 complete sticker rows. Approximate single-template capacities are:

- Surface only: 6 per row × 28 rows = **168 stickers**.
- Wire only: 3 per row × 28 rows = **84 stickers**.

### Packing algorithm

Because both templates have the same height, use deterministic one-dimensional row packing instead of general two-dimensional bin packing:

1. Expand queue items by their requested copy count.
2. Keep a stable identity order within each template.
3. Place 65 mm wire stickers first, then fill remaining row width with 30 mm surface stickers where possible.
4. Use best-fit placement against the remaining width of existing rows before creating a new row.
5. Start a new A4 page after the configured usable row count is filled.
6. Never scale a sticker to make it fit; move it to another row or page.

The preview shows page count, sticker count, unused horizontal space, overflow/name warnings, and a visible A4 boundary. Screen-only controls are hidden under print media. Printable pages contain only sticker content and cutting lines.

## Print lifecycle

1. The operator chooses **Prepare print**, then explicitly selects all unclaimed items or only the current filtered matches.
2. The backend atomically claims them, stores trusted label snapshots, and returns those exact snapshots under one claim token.
3. The client builds the deterministic A4 preview and validates all physical dimensions and text-fit warnings.
4. The operator chooses **Print**, which calls the browser print dialog.
5. When the print dialog closes, show a confirmation with two explicit outcomes:
   - **Printed successfully:** transactionally write `STICKER_BATCH_PRINTED` from the trusted claim snapshots and remove the claimed queue items.
   - **Keep in queue:** release the claim without removing them.
6. If the page closes or loses connectivity, the stale claim expires automatically.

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
- Lock or otherwise serialize queue rows during claim, update, and removal operations.
- Reject missing devices and return per-ID results for already queued devices.
- Re-resolve official bundle relationships transactionally when claiming a print preview.
- Do not trust client-provided bundle names, user names, device types, template kinds, or claim ownership.
- Prevent one administrator from finishing or releasing another administrator's active claim.
- Keep queue operations transactional and retry-safe.
- Exclude passwords, credentials, and unrelated user fields from all queue projections.
- Write one `STICKER_BATCH_PRINTED` event transactionally with confirmed queue removal and never accept client-authored label snapshots or actor attribution.

## SQL organization

During the current reset-driven initial schema phase, update the original migration groups rather than adding corrective amendments:

- Add the queue table to the public table definitions.
- Add entity-specific foreign keys and checks in the next appropriate `3xx_constraint_sticker_print_queue.sql` slot.
- Add queue lookup/claim indexes in the appropriate `4xx` migration.
- Add access grants/RLS in the appropriate `6xx` migration.
- Add any timestamp trigger in a responsibility-specific `7xx` migration.
- Give each public Sticker Printing RPC its own unique `9xx` migration after the current sequence.
- Add `STICKER_BATCH_PRINTED` to the original System Log enum migration and update the existing interpreter/source contracts together.
- Regenerate `src/types/database.ts` after migration replay.

Add a top-of-file responsibility comment to every new RPC or trigger migration. Keep public application RPCs in `public` and internal claim/projection helpers in `private`.

## Maintenance and backup interaction

The queue is intentionally transient and is not restored after a database reset. Application backup continues to preserve users, devices, official bundle assignments, memberships, and placements; it does not include pending sticker work or active print claims.

Update Maintenance documentation to list the Sticker Printing queue among excluded operational drafts. Restore target preflight should reject nonempty queue rows if the table exists, because a reconstruction restore must begin with only approved seeded data or a matching partial application restore.

Do not delete or modify queued rows during backup. Their presence does not block backup.

## Suggested frontend decomposition

```text
src/features/sticker-printing/
├── actions/
│   ├── add-sticker-queue-items.ts
│   ├── claim-sticker-print.ts
│   ├── load-sticker-printing.ts
│   ├── remove-sticker-queue-items.ts
│   ├── resolve-sticker-print.ts
│   └── update-sticker-copies.ts
├── components/
│   ├── sticker-printing-workspace.tsx
│   ├── sticker-queue-grid.tsx
│   ├── sticker-queue-item.tsx
│   ├── modal-sticker-queue-item.tsx
│   ├── sticker-print-controls.tsx
│   ├── sticker-print-preview.tsx
│   ├── sticker-a4-page.tsx
│   ├── surface-sticker.tsx
│   └── wire-sticker.tsx
├── context/
│   ├── sticker-printing-context.ts
│   ├── sticker-printing-provider.tsx
│   └── use-sticker-printing.ts
├── lib/
│   ├── contracts.ts
│   ├── first-name-label.ts
│   ├── pack-stickers.ts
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
- Claims are atomic; two administrators cannot claim the same device simultaneously.
- Only the claim owner can release or finish an active claim.
- Stale claims become available without removing queue items.
- Failed operations leave no partial claims, quantity changes, or removals.
- Successful print completion creates exactly one `STICKER_BATCH_PRINTED` event and removes exactly the rows owned by that claim.
- Audit metadata comes from the verified actor and stored claim snapshots, including exact template, copies, bundle label, and printed user label.
- Audit failure rolls back queue removal, while claim release and print cancellation create no audit event.
- Another actor cannot complete a claim or forge its audit attribution.

### Unit tests

- First-name extraction handles whitespace, one member, two members, multiple members, repeated first names, and no members.
- Every device enum maps to exactly one approved template.
- Chair maps to Surface.
- Surface dimensions remain exactly 30 mm × 10 mm.
- Wire dimensions remain exactly 65 mm × 10 mm.
- Mixed row packing is deterministic and never exceeds configured page width or height.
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
- Devices and official bundle devices add to the same shared queue.
- Borrowed-in devices cannot be selected from Bundle details.
- Duplicate additions produce accurate feedback.
- Filter or bundle changes clear the appropriate local selection state.
- Submission failures preserve selection for retry.
- The Sticker Printing workspace uses a sticky System Logs–style header and never renders a management split pane.
- Search verifies matching device, bundle, and user values against the complete shared queue.
- Template and device-type filters use stable feature constants rather than loaded result values.
- The result statement distinguishes matching rows from total queued rows.
- Queue items render as `ListItem` cards in a responsive one/two/three-column grid.
- Clicking a queue item opens its modal preview; clicking its annotation `X` does not open the modal.
- Confirmed single-item removal preserves current search, filters, sort, and grid position where practical.
- Claimed rows disable their `X` removal control for other administrators.

### Print verification

- Print-media layout produces A4 portrait pages with no application chrome.
- Browser geometry matches 30 × 10 mm and 65 × 10 mm within a small rendering tolerance.
- Mixed template sheets have no overlap or clipping.
- Cutting borders remain visible in monochrome and color printing.
- Browser zoom and responsive breakpoints do not change physical print dimensions.
- Print cancellation retains queue items.
- Confirmed success removes only the claimed printed items.
- Confirmed success appears in System Logs with correct batch/device/sticker counts and interpretable English output.
- A physical inkjet calibration page is measured with a ruler before release.

### Repository checks

- Replay the complete migration sequence against a disposable local Supabase stack.
- Run rollback-only Sticker Printing SQL tests.
- Regenerate database types.
- Run unit tests, lint, TypeScript, production build, and relevant browser tests.
- Check print preview at desktop and mobile widths even though print geometry remains fixed.

## Implementation sequence

1. Approve the editable defaults and review points at the end of this document.
2. Add the queue table, constraints, access controls, trusted claim snapshots, claim behavior, and public RPCs.
3. Add rollback-only database tests and regenerate database types.
4. Implement pure first-name, template-classification, physical-dimension, and packing utilities with unit tests.
5. Implement the Sticker Printing provider, queue page, navigation/access entry, and queue mutations.
6. Build the surface and wire sticker components and fixed A4 preview.
7. Implement print claiming, browser-print lifecycle, release, transactional `STICKER_BATCH_PRINTED` creation, confirmed removal, and System Log interpretation/export support.
8. Add the reusable long-press selection behavior and floating selection control.
9. Integrate selection into Devices without changing existing detail/create/edit behavior.
10. Integrate official-device selection into Bundle details while excluding borrowed-in devices.
11. Update Maintenance documentation and restore preflight for the transient queue.
12. Complete automated checks and physical inkjet/ruler calibration.

## Acceptance criteria

- Active IT and Executive users share one persistent sticker queue.
- A device can be queued from Devices or from its official Bundle details.
- The dedicated page uses the System Logs–style sticky header with search, stable filters, sort, and Prepare print controls.
- Search and filters make it possible to verify an item against the complete shared queue and show matching/total counts.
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
- Mixed stickers are packed deterministically onto A4 pages without scaling or overlap.
- Printed cutting lines are usable for manual cutter/scissor trimming.
- Cancelling or closing the print dialog does not remove pending items.
- Only explicit successful-print confirmation removes the claimed queue items.
- Every successful confirmation creates exactly one interpretable `STICKER_BATCH_PRINTED` audit event from the trusted printed snapshot.
- Queue staging, manual removal, preview, claim release, and print cancellation do not create audit events.
- Backend permissions, concurrency rules, input bounds, and claim ownership are enforced independently of the UI.
- The queue remains outside backup reconstruction data and does not block backup.

## Review points before implementation

These values are proposed so the plan is executable, but they remain intentionally easy to edit:

1. **Long-press duration:** proposed 500 ms.
2. **Pointer movement tolerance:** proposed 8 px.
3. **Maximum copies per device:** proposed 10.
4. **Claim expiry:** proposed 15 minutes.
5. **Default print inset:** proposed 5 mm on all A4 sides.
6. **Sticker gap:** proposed 0 mm because the printed borders are shared cutting references.
7. **Multi-name minimum font size:** define after rendering the real 30 mm and 65 mm templates.
8. **Post-print confirmation wording:** proposed `Printed successfully` and `Keep in queue`.

