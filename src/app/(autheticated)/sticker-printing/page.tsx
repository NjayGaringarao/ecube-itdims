// Access checks and initial queue reads may suspend before rendering.
export const instant = false;

import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import { loadStickerQueue } from "@/features/sticker-printing/actions/load-sticker-queue";
import StickerPrintingWorkspace from "@/features/sticker-printing/components/sticker-printing-workspace";
import { StickerPrintingProvider } from "@/features/sticker-printing/context/sticker-printing-provider";

async function StickerPrintingPage() {
  await requireManager();
  const initial = await loadStickerQueue();
  if (!initial.ok) throw new Error(initial.error);
  return (
    <StickerPrintingProvider initial={initial.data}>
      <StickerPrintingWorkspace />
    </StickerPrintingProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Loading sticker queue" />}>
      <StickerPrintingPage />
    </Suspense>
  );
}
