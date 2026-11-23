"use client";

import { Toast } from "@/components/ui/toast";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { ModalPrintCandidate } from "./modal-print-candidate";
import { StickerPrintingFeed } from "./sticker-printing-feed";

export default function StickerPrintingWorkspace() {
  const { notice, dismissNotice } = useStickerPrinting();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <StickerPrintingFeed />
      <ModalPrintCandidate />
      {notice && (
        <Toast variant="success" message={notice} onDismiss={dismissNotice} />
      )}
    </div>
  );
}
