import type { StickerPrintBatch } from "./types";

export const stickerPrintHandoffKey = "ecube-sticker-print-job";
export const stickerPrintRoute = "/sticker-printing/print";

export function handOffStickerPrint(
  target: Window,
  batch: StickerPrintBatch,
) {
  target.sessionStorage.setItem(stickerPrintHandoffKey, JSON.stringify(batch));
  target.location.replace(stickerPrintRoute);
}
