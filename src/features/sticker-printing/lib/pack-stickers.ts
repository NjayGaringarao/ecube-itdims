import type { StickerLabel } from "./types";
import {
  printableArea,
  STICKER_HEIGHT_MM,
  SURFACE_STICKER_WIDTH_MM,
  WIRE_STICKER_WIDTH_MM,
} from "../constants/print-dimensions.ts";

const defaultPrintableArea = printableArea();
const templateGapMm = 3;

export type PackedSticker = StickerLabel & {
  key: string;
  width: typeof SURFACE_STICKER_WIDTH_MM | typeof WIRE_STICKER_WIDTH_MM;
};
export type StickerRow = { items: PackedSticker[]; used: number; gapBeforeMm: number };
export type StickerPage = { rows: StickerRow[] };

export function packStickers(
  labels: StickerLabel[],
  usableWidth = defaultPrintableArea.width,
  rowsPerPage = defaultPrintableArea.rows,
): StickerPage[] {
  const expanded = labels
    .flatMap((label) =>
      Array.from({ length: label.copies }, (_, index) => ({
        ...label,
        copies: 1,
        key: `${label.device_id}-${index + 1}`,
        width: (
          label.template === "WIRE"
            ? WIRE_STICKER_WIDTH_MM
            : SURFACE_STICKER_WIDTH_MM
        ) as PackedSticker["width"],
      })),
    )
    .sort(
      (left, right) =>
        right.width - left.width ||
        left.device_id.localeCompare(right.device_id) ||
        left.key.localeCompare(right.key),
    );
  const pages: StickerPage[] = [];
  let currentPage: StickerPage | undefined;
  let usedHeightMm = 0;
  const usableHeightMm = rowsPerPage * STICKER_HEIGHT_MM;

  for (const sticker of expanded) {
    let row = currentPage?.rows.at(-1);
    const isTemplateChange = row !== undefined && row.items[0].template !== sticker.template;
    if (!row || isTemplateChange || row.used + sticker.width > usableWidth) {
      let gapBeforeMm = isTemplateChange ? templateGapMm : 0;
      if (!currentPage || usedHeightMm + gapBeforeMm + STICKER_HEIGHT_MM > usableHeightMm) {
        currentPage = { rows: [] };
        pages.push(currentPage);
        usedHeightMm = 0;
        gapBeforeMm = 0;
      }
      row = { items: [], used: 0, gapBeforeMm };
      currentPage.rows.push(row);
      usedHeightMm += gapBeforeMm + STICKER_HEIGHT_MM;
    }
    row.items.push(sticker);
    row.used += sticker.width;
  }
  return pages;
}
