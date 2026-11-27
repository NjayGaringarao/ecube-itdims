import type { StickerLabel } from "./types";
import {
  printableArea,
  STICKER_GAP_MM,
  SURFACE_STICKER_WIDTH_MM,
  TEMPLATE_GAP_MM,
  WIRE_STICKER_WIDTH_MM,
} from "../constants/print-dimensions.ts";

const defaultPrintableArea = printableArea();

export type PackedSticker = StickerLabel & {
  key: string;
  width: typeof SURFACE_STICKER_WIDTH_MM | typeof WIRE_STICKER_WIDTH_MM;
};
export type StickerRow = { items: PackedSticker[]; used: number; gapBeforeMm: number };

export function packStickers(
  labels: StickerLabel[],
  usableWidth = defaultPrintableArea.width,
): StickerRow[] {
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
  const rows: StickerRow[] = [];

  for (const sticker of expanded) {
    let row = rows.at(-1);
    const isTemplateChange =
      row !== undefined && row.items[0].template !== sticker.template;
    const horizontalGap = row?.items.length ? STICKER_GAP_MM : 0;
    const exceedsWidth =
      row !== undefined &&
      !isTemplateChange &&
      row.used + horizontalGap + sticker.width > usableWidth;

    if (!row || isTemplateChange || exceedsWidth) {
      const gapBeforeMm = !row
        ? 0
        : isTemplateChange
          ? TEMPLATE_GAP_MM
          : STICKER_GAP_MM;
      row = { items: [], used: 0, gapBeforeMm };
      rows.push(row);
    }
    const gap = row.items.length ? STICKER_GAP_MM : 0;
    row.items.push(sticker);
    row.used += gap + sticker.width;
  }
  return rows;
}
