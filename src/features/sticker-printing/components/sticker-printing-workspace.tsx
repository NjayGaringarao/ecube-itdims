"use client";

import { Toast } from "@/components/ui/toast";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { ModalPrintCandidate } from "./modal-print-candidate";
import { ControlBar } from "./control-bar";
import { PrintCandidateGrid } from "./print-candidate-grid";

export default function StickerPrintingWorkspace() {
  const { notice, dismissNotice } = useStickerPrinting();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <section
        className="relative flex min-h-0 flex-col"
        aria-label="Print candidates"
      >
        <ControlBar />
        <PrintCandidateGrid />
      </section>
      <ModalPrintCandidate />
      {notice && (
        <Toast variant="success" message={notice} onDismiss={dismissNotice} />
      )}
    </div>
  );
}
