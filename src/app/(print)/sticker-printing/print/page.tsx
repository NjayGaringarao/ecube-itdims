// The print route intentionally bypasses the application shell.
export const instant = false;

import { requireManager } from "@/features/app-shell/lib/actor";
import { StickerPrintDocument } from "@/features/sticker-printing/components/sticker-print-document";

export const metadata = { title: "Sticker print" };

export default async function Page() {
  await requireManager();
  return <StickerPrintDocument />;
}
