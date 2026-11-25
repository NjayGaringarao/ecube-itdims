export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const STICKER_HEIGHT_MM = 10;
export const SURFACE_STICKER_WIDTH_MM = 30;
export const WIRE_STICKER_WIDTH_MM = 70;
export const DEFAULT_PAGE_INSET_MM = 3;

export function printableArea(
  top = DEFAULT_PAGE_INSET_MM,
  right = DEFAULT_PAGE_INSET_MM,
  bottom = DEFAULT_PAGE_INSET_MM,
  left = DEFAULT_PAGE_INSET_MM,
) {
  return {
    width: A4_WIDTH_MM - left - right,
    rows: Math.floor((A4_HEIGHT_MM - top - bottom) / STICKER_HEIGHT_MM),
  };
}
