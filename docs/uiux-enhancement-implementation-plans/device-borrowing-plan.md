# Device Borrowing Implementation Plan

Status — Implemented.

Build a separate **Borrow** page for active IT and Executive administrators. A borrow records a device’s temporary use by a receiving bundle while preserving its official allocation in `device.bundle_id`. Devices may come from another bundle or from unallocated inventory. A return deletes the active row; append-only system-log events retain the creation and return history. See the [backlog](uiux-enhancement-backlog.md#the-borrow-concept) and [database contract](../backend-implementation-plans/BP00-database-contract.md).

## Database design

- `public.device_borrow` stores active loans only, with one UUID per device, nullable source bundle ID, receiving bundle ID, request UUID, and creation time. A pair is a read-time grouping; inventory is represented by a null source. Unique device and request/device constraints prevent conflicting active rows. Device and bundle references prevent deletion while referenced by an active loan.
- Creation validates that all selected devices are available, are in inventory status, and match the reviewed source. It adds one row per device in a transaction and emits a `BORROW_CREATED` event per row. The request UUID remains idempotent after returns by checking append-only creation events. Returning deletes one active row and emits `BORROW_RESOLVED` atomically; the event snapshots preserve its history without foreign keys.
- The Borrow page groups active rows by source and receiving bundle using a stable derived group key; each device tile retains its individual active-row UUID for return.

## Reads and UI

- Use a dedicated `/borrows` route and navigation entry for IT and Executive. Keep the draft and mutations in the Borrow feature. Open **Create borrow** and choose an origin bundle or unallocated inventory first. Select one or more eligible devices from that origin, then choose a different receiving bundle. Changing the origin clears the device and receiving-bundle selections. Use shared pickers and form primitives. Preserve the draft on validation or stale-selection failure and refresh eligibility before retry. Show each active pair once with a **From** header, receiving bundle, and a grid of device tiles. Confirm the individual device before recording its return.
- Extend the membership-scoped personal bundle projection with separate arrays for **Devices**, **Borrow In**, and **Borrowed Out** under **Deployment Map** and **Bundle name**. Keep the map’s placement tied to the bundle’s deployment. Return empty arrays consistently and keep the existing bundle cursor and access checks. Render **Borrow In** and **Borrowed Out** independently only when their respective arrays contain active borrows. Omit both headings and sections when both arrays are empty.
- **Devices** shows officially allocated devices with no active borrow. **Borrow In** shows active borrows received by the bundle, including inventory devices. **Borrowed Out** shows active borrows sourced from the bundle and excludes those devices from **Devices**. A returned device reappears under its official bundle, or in available inventory if unallocated.
- Project only the dashboard fields needed to identify equipment and the counterpart bundle name as plain text without a link. Keep audit metadata in management views. Update manager device, bundle, and deployment views to distinguish official allocation from active use. Preserve selected official assignments when editing and explain why an active loan blocks changing them.
- Apply the same availability rule across inventory counts, available-device lists, and assignment pickers. Unallocated inventory is available only when it has no active borrow. A bundled device can be eligible for the Borrow picker without being eligible for a new official assignment.

## Implementation and verification

1. Update the database contract with the confirmed borrowing rules. Add migrations following repository ordering and the applicable migration-history policy. Verify database replay and regenerate database types through the local workflow.
2. Implement audited RPCs and inventory guards, then update management and personal bundle read projections and availability queries.
3. Build the Borrow page and connect the bundle dashboard sections. Refresh affected reads after confirmed creation or return.
4. Verify bundle-to-bundle and inventory-to-bundle flows, active and repeated returns, retry after an uncertain result (including after a return), undeployed receiving bundles, and deletion blocked only while an active borrow references a device or bundle. Check stale source changes, simultaneous creates, and borrow races with assignment, disposal, and deletion. Confirm denied writes for TL, Agent, inactive and anonymous sessions, membership isolation on reads, and audit rollback on failed writes.
5. Verify both source and receiving dashboards, the exclusion from **Devices**, and independent section visibility for bundles with incoming borrows, outgoing borrows, both, or neither. Confirm that the section disappears when its last active borrow is returned. Check inventory count/list consistency and the create and return flows at desktop and mobile widths.

## Verification results

The grouped schema and retained-row history described in this earlier implementation record are superseded by BP12. The canonical schema now uses active-only device rows and event-sourced return history.
