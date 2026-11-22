"use client";

import { use } from "react";
import { StickerPrintingContext } from "./sticker-printing-context";

export function useStickerPrinting() {
  const context = use(StickerPrintingContext);
  if (!context)
    throw new Error("useStickerPrinting must be used within StickerPrintingProvider");
  return context;
}
