"use client";

import { useEffect, useRef, useState, type RefObject, type PointerEvent as ReactPointerEvent } from "react";
import { GRID } from "@/features/deployment/constant/deployment";
import { containsCell, fitViewport, screenToCell, zoomAt } from "@/features/deployment/lib/geometry";
import type { Bounds, Cell, Deployment, Viewport } from "@/features/deployment/lib/types";

type Gesture =
  | { kind: "idle" | "blocked" }
  | { kind: "press" | "pan"; start: Cell; view: Viewport; cell: Cell; sourceId: string | null; isTouch: boolean }
  | { kind: "pinch"; midpoint: Cell; distance: number; view: Viewport }
  | { kind: "drag"; sourceId: string };
export type DragPreview = { sourceId: string; point: Cell; target: Cell; isValid: boolean };
const distance = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Cell, b: Cell) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function minimumScale(bounds: Bounds, element: HTMLDivElement) {
  return Math.min(GRID.minZoom, fitViewport(bounds, element.clientWidth, element.clientHeight).scale);
}

export function useMapGestures({ container, view, setView, bounds, placements, onSelect, onMove }: {
  container: RefObject<HTMLDivElement | null>; view: Viewport; setView: (view: Viewport) => void;
  bounds: Bounds; placements: Deployment[]; onSelect: (cell: Cell) => void; onMove: (id: string, cell: Cell) => void;
}) {
  const [drag, setDrag] = useState<DragPreview | null>(null);
  const pointers = useRef(new Map<number, Cell>());
  const gesture = useRef<Gesture>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ view, setView, bounds, placements, onSelect, onMove });
  useEffect(() => { latest.current = { view, setView, bounds, placements, onSelect, onMove }; }, [view, setView, bounds, placements, onSelect, onMove]);
  function clearTimer() { if (timer.current) clearTimeout(timer.current); timer.current = null; }
  function publishView(next: Viewport) { latest.current.view = next; latest.current.setView(next); }
  function point(event: { clientX: number; clientY: number }): Cell {
    const rect = container.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as Element).closest("[data-map-controls]")) return;
    if (event.button !== 0) return;
    event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); event.currentTarget.setPointerCapture(event.pointerId);
    const at = point(event);
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size >= 2) {
      clearTimer(); setDrag(null);
      const [a, b] = Array.from(pointers.current.values());
      gesture.current = { kind: "pinch", midpoint: midpoint(a, b), distance: Math.max(1, distance(a, b)), view: latest.current.view };
      return;
    }
    clearTimer();
    const cell = screenToCell(at, latest.current.view);
    const source = latest.current.placements.find((item) => item.coordinate_x === cell.x && item.coordinate_y === cell.y);
    gesture.current = { kind: "press", start: at, view: latest.current.view, cell, sourceId: source?.id ?? null, isTouch: event.pointerType === "touch" };
    if (source) timer.current = setTimeout(() => {
      if (gesture.current.kind !== "press" || pointers.current.size !== 1) return;
      gesture.current = { kind: "drag", sourceId: source.id };
      setDrag({ sourceId: source.id, point: at, target: cell, isValid: true });
    }, GRID.longPressMs);
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const at = point(event); pointers.current.set(event.pointerId, at);
    const active = gesture.current;
    if (active.kind === "pinch" && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const mid = midpoint(a, b);
      const scaled = zoomAt(active.view, active.midpoint, active.view.scale * distance(a, b) / active.distance, minimumScale(latest.current.bounds, container.current!));
      publishView({ ...scaled, x: scaled.x + mid.x - active.midpoint.x, y: scaled.y + mid.y - active.midpoint.y });
      return;
    }
    if (active.kind === "press" && distance(at, active.start) > GRID.dragThreshold) {
      clearTimer();
      if (active.isTouch) { gesture.current = { kind: "blocked" }; return; }
      gesture.current = { ...active, kind: "pan" };
    }
    const current = gesture.current;
    if (current.kind === "pan") publishView({ ...current.view, x: current.view.x + at.x - current.start.x, y: current.view.y + at.y - current.start.y });
    if (current.kind === "drag") {
      const target = screenToCell(at, latest.current.view);
      setDrag({ sourceId: current.sourceId, point: at, target, isValid: containsCell(latest.current.bounds, target) });
    }
  }
  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const at = point(event);
    const active = gesture.current;
    clearTimer(); pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      if (active.kind === "press" && distance(at, active.start) <= GRID.dragThreshold && containsCell(latest.current.bounds, active.cell)) latest.current.onSelect(active.cell);
      if (active.kind === "drag") {
        const target = screenToCell(at, latest.current.view);
        if (containsCell(latest.current.bounds, target)) latest.current.onMove(active.sourceId, target);
      }
      gesture.current = { kind: "idle" };
    } else gesture.current = { kind: "blocked" };
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function cancel() { clearTimer(); pointers.current.clear(); gesture.current = { kind: "idle" }; setDrag(null); }
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = element!.getBoundingClientRect();
      const at = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const current = latest.current;
      const next = zoomAt(current.view, at, current.view.scale * Math.exp(-event.deltaY * 0.002), minimumScale(current.bounds, element!));
      current.view = next; current.setView(next);
    }
    element.addEventListener("wheel", wheel, { passive: false });
    const blur = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; pointers.current.clear(); gesture.current = { kind: "idle" }; setDrag(null); };
    window.addEventListener("blur", blur);
    return () => { element.removeEventListener("wheel", wheel); window.removeEventListener("blur", blur); if (timer.current) clearTimeout(timer.current); };
  }, [container]);
  return { drag, cancel, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, onLostPointerCapture: () => { if (pointers.current.size) cancel(); }, onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => { if (event.key === "Escape") cancel(); } } };
}
