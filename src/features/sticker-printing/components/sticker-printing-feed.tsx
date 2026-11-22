"use client";

import { useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { StickerQueueGrid } from "./sticker-queue-grid";

export function StickerPrintingFeed() {
  const [isClearConfirmationOpen, setIsClearConfirmationOpen] = useState(false);
  const {
    query,
    matching,
    total,
    isPending,
    removingId,
    setQuery,
    startPrint,
    clearQueue,
  } = useStickerPrinting();

  return (
    <section className="relative flex min-h-0 flex-col" aria-label="Sticker queue">
      <div className="sticky top-0 z-40 space-y-2 bg-background/30 p-4 backdrop-blur-xs">
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search queued stickers"
            placeholder="Search queued stickers"
            className="h-11 min-w-0 max-w-xl flex-1 md:h-9"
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
              Clear queue
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-11 md:h-9"
              disabled={isPending || total === 0}
              onClick={startPrint}
            >
              <Printer />
              Print
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {matching} matching · {total} queued
        </p>
      </div>
      <StickerQueueGrid />
      <ConfirmDialog
        open={isClearConfirmationOpen}
        onOpenChange={setIsClearConfirmationOpen}
        title="Clear sticker queue?"
        description="Remove all queued stickers, including those outside the current search results."
        confirmLabel="Clear queue"
        confirmVariant="destructive"
        isLoading={isPending || removingId !== null || total === 0}
        onConfirm={() => {
          setIsClearConfirmationOpen(false);
          clearQueue();
        }}
      />
    </section>
  );
}
