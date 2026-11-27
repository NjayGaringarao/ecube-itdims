// Access checks and initial queue reads may suspend before rendering.
export const instant = false;

import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import { loadPrintCandidates } from "@/features/sticker-printing/actions/load-print-candidates";
import { StickerPrintingProvider } from "@/features/sticker-printing/context/sticker-printing-provider";
import StickerPrintingManagement from "@/features/sticker-printing/components/sticker-printing-management";

async function StickerPrintingPage() {
  await requireManager();
  const initial = await loadPrintCandidates();
  if (!initial.ok) throw new Error(initial.error);
  return (
    <StickerPrintingProvider initial={initial.data}>
      <StickerPrintingManagement />
    </StickerPrintingProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Loading print candidates" />}>
      <StickerPrintingPage />
    </Suspense>
  );
}
