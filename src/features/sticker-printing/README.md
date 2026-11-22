# Sticker Printing

Sticker Printing owns the shared manager queue, live official label projection, print batches, A4 composition, and confirmed batch audit. Devices and Bundles keep their own temporary selection state and submit only device IDs through Sticker Printing actions.

Queue data is shared by active IT and Executive users and remains behind manager-authorized RPCs. A server-signed snapshot supplies the exact labels for the printer tab and the `STICKER_BATCH_PRINTED` event. Opening or closing the print tab leaves the queue available. Clear queue removes all pending stickers after confirmation. Draft queue operations are not audit events.

Surface stickers are 30 × 10 mm. Wire stickers are 65 × 10 mm. Browser printing uses fixed A4 millimetre geometry with 3 mm page margins and requires 100% scale. Print opens a new tab and invokes the built-in browser print dialog after the document renders.
