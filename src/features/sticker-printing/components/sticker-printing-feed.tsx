"use client";

import { useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { PrintCandidateGrid } from "./print-candidate-grid";
import { cn } from "@/utils/style";

export function StickerPrintingFeed() {
  const [isClearConfirmationOpen, setIsClearConfirmationOpen] = useState(false);
  const {
    query,
    total,
    isPending,
    removingId,
    setQuery,
    startPrint,
    clearCandidates,
  } = useStickerPrinting();

  return (
    <section
      className="relative flex min-h-0 flex-col"
      aria-label="Print candidates"
    >
      <div
        className={cn(
          "sticky top-0 z-40 space-y-2 bg-background/30 p-4 backdrop-blur-xs",
          "flex flex-row items-center justify-between gap-4",
        )}
      >
        <Input
          aria-label="Search print candidates"
          placeholder="Search Device ID, User, Bundle"
          className="h-11 min-w-0 max-w-xl flex-1 md:h-9 m-0"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-11 md:h-9"
            disabled={isPending || removingId !== null || total === 0}
            onClick={() => setIsClearConfirmationOpen(true)}
          >
            <Trash2 />
            Clear
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-11 md:h-9"
            disabled={isPending || total === 0}
            onClick={startPrint}
          >
            <Printer />
            Print
          </Button>
        </div>
      </div>
      <PrintCandidateGrid />
      <ConfirmDialog
        open={isClearConfirmationOpen}
        onOpenChange={setIsClearConfirmationOpen}
        title="Clear print candidates?"
        description="Remove all print candidates, including those outside the current search results."
        confirmLabel="Clear candidates"
        confirmVariant="destructive"
        isLoading={isPending || removingId !== null || total === 0}
        onConfirm={() => {
          setIsClearConfirmationOpen(false);
          clearCandidates();
        }}
      />
    </section>
  );
}
