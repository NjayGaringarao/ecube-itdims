import type { Bounds, MapFocusCell } from "./types";

export function focusCellBounds(
  focusCells: readonly MapFocusCell[],
): Bounds | null {
  if (!focusCells.length) return null;

  const bounds = focusCells.reduce(
    (current, { cell }) => ({
      minX: Math.min(current.minX, cell.x),
      maxX: Math.max(current.maxX, cell.x),
      minY: Math.min(current.minY, cell.y),
      maxY: Math.max(current.maxY, cell.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );

  return {
    minX: bounds.minX - 1,
    maxX: bounds.maxX + 1,
    minY: bounds.minY - 1,
    maxY: bounds.maxY + 1,
  };
}
