import { GRID } from "@/features/deployment/constant/deployment";
import type { Bounds, Cell, MapOccupancy, Viewport } from "./types";

export function gridBounds(deployments: MapOccupancy[]): Bounds {
  if (!deployments.length) return { minX: -3, maxX: 3, minY: -3, maxY: 3 };
  return deployments.reduce((bounds, item) => ({
    minX: Math.min(bounds.minX, item.coordinate_x - GRID.padding), maxX: Math.max(bounds.maxX, item.coordinate_x + GRID.padding),
    minY: Math.min(bounds.minY, item.coordinate_y - GRID.padding), maxY: Math.max(bounds.maxY, item.coordinate_y + GRID.padding),
  }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
}
export function containsCell(bounds: Bounds, cell: Cell) {
  return Number.isSafeInteger(cell.x) && Number.isSafeInteger(cell.y) && cell.x >= bounds.minX && cell.x <= bounds.maxX && cell.y >= bounds.minY && cell.y <= bounds.maxY;
}
export function screenToCell(point: Cell, view: Viewport): Cell {
  return { x: Math.floor((point.x - view.x) / (GRID.cellSize * view.scale)), y: Math.floor((point.y - view.y) / (GRID.cellSize * view.scale)) };
}
export function zoomAt(view: Viewport, point: Cell, scale: number, minScale: number = GRID.minZoom): Viewport {
  const nextScale = Math.max(minScale, Math.min(GRID.maxZoom, scale));
  return { scale: nextScale, x: point.x - (point.x - view.x) * nextScale / view.scale, y: point.y - (point.y - view.y) * nextScale / view.scale };
}
export function fitViewport(bounds: Bounds, width: number, height: number): Viewport {
  const worldWidth = (bounds.maxX - bounds.minX + 1) * GRID.cellSize;
  const worldHeight = (bounds.maxY - bounds.minY + 1) * GRID.cellSize;
  const scale = Math.min(1, Math.max(1, width - 32) / worldWidth, Math.max(1, height - 32) / worldHeight);
  return { scale, x: (width - worldWidth * scale) / 2 - bounds.minX * GRID.cellSize * scale, y: (height - worldHeight * scale) / 2 - bounds.minY * GRID.cellSize * scale };
}
export function visibleCells(bounds: Bounds, view: Viewport, width: number, height: number): Cell[] {
  const start = screenToCell({ x: 0, y: 0 }, view);
  const end = screenToCell({ x: width, y: height }, view);
  const cells: Cell[] = [];
  for (let y = Math.max(bounds.minY, start.y); y <= Math.min(bounds.maxY, end.y); y++) {
    for (let x = Math.max(bounds.minX, start.x); x <= Math.min(bounds.maxX, end.x); x++) cells.push({ x, y });
  }
  return cells;
}
