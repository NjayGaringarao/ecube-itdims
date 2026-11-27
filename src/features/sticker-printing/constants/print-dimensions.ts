export const A4_WIDTH_MM = 210;
export const STICKER_HEIGHT_MM = 10;
export const STICKER_GAP_MM = 0.5;
export const TEMPLATE_GAP_MM = 3;
export const SURFACE_STICKER_WIDTH_MM = 30;
export const WIRE_STICKER_WIDTH_MM = 70;
export const DEFAULT_PAGE_INSET_MM = 5;

export function printableArea(
  left = DEFAULT_PAGE_INSET_MM,
  right = DEFAULT_PAGE_INSET_MM,
) {
  return {
    width: A4_WIDTH_MM - left - right,
  };
}
