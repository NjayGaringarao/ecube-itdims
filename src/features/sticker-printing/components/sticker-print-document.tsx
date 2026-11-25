"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { parseStickerPrintBatch } from "../lib/contracts";
import { fitStickerText } from "../lib/fit-sticker-text";
import { packStickers, type StickerRow } from "../lib/pack-stickers";
import { stickerPrintHandoffKey } from "../lib/print-handoff";
import { printableArea } from "../constants/print-dimensions";
import type { StickerPrintBatch } from "../lib/types";
import { StickerLabel } from "./sticker-label";
import "./sticker-print.css";

function renderStickerRows(rows: StickerRow[]) {
  return rows.map((row) =>
    row.items.map((sticker) => (
      <StickerLabel key={sticker.key} sticker={sticker} />
    )),
  );
}

export function StickerPrintDocument() {
  const [printJob, setPrintJob] = useState<StickerPrintBatch | null>(null);
  const [loadError, setLoadError] = useState("");
  const hasOpenedPrintDialog = useRef(false);
  const printable = printableArea();
  const pages = useMemo(
    () =>
      printJob
        ? packStickers(printJob.items, printable.width, printable.rows)
        : [],
    [printJob, printable.rows, printable.width],
  );
  useEffect(() => {
    document.documentElement.classList.add("sticker-print-document");
    document.body.classList.add("sticker-print-document");
    const timer = window.setTimeout(() => {
      const serialized = sessionStorage.getItem(stickerPrintHandoffKey);
      sessionStorage.removeItem(stickerPrintHandoffKey);
      if (!serialized) {
        setLoadError(
          "This printer tab has no sticker batch. Return to Sticker Printing and choose Print again.",
        );
        return;
      }
      try {
        const batch = parseStickerPrintBatch(JSON.parse(serialized));
        if (!batch) throw new Error("Invalid sticker print batch.");
        setPrintJob(batch);
      } catch {
        setLoadError(
          "The sticker batch could not be loaded. Return to Sticker Printing and choose Print again.",
        );
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.documentElement.classList.remove("sticker-print-document");
      document.body.classList.remove("sticker-print-document");
    };
  }, []);

  useEffect(() => {
    if (!printJob || hasOpenedPrintDialog.current) return;
    let isCancelled = false;
    let firstFrame = 0;
    let secondFrame = 0;
    const closeAfterPrint = () => window.close();
    const timer = window.setTimeout(() => {
      firstFrame = window.requestAnimationFrame(() => {
        secondFrame = window.requestAnimationFrame(async () => {
          await document.fonts.ready;
          if (isCancelled || hasOpenedPrintDialog.current) return;
          hasOpenedPrintDialog.current = true;
          fitStickerText(document);
          window.addEventListener("afterprint", closeAfterPrint, { once: true });
          window.print();
        });
      });
    }, 100);
    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.removeEventListener("afterprint", closeAfterPrint);
    };
  }, [printJob]);

  if (loadError)
    return (
      <main className="flex h-full items-center justify-center p-6">
        <div className="max-w-lg space-y-4 text-center">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.close()}
          >
            Close tab
          </Button>
        </div>
      </main>
    );

  if (!printJob) return <Loading label="Loading sticker print" />;

  return (
    <main className="sticker-print-root h-full overflow-y-auto bg-muted/30">
      <div className="sticker-print-pages flex flex-col items-center gap-6 p-4">
        {pages.map((page, pageIndex) => {
          const wireRows = page.rows.filter(
            (row) => row.items[0].template === "WIRE",
          );
          const surfaceRows = page.rows.filter(
            (row) => row.items[0].template === "SURFACE",
          );

          return (
            <section
              key={pageIndex}
              className="sticker-print-sheet flex flex-col gap-4"
              aria-label={`A4 sticker page ${pageIndex + 1}`}
            >
              <div className="flex flex-row flex-wrap gap-0.5">
                {renderStickerRows(wireRows)}
              </div>
              <div className="flex flex-row flex-wrap gap-0.5">{renderStickerRows(surfaceRows)}</div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
