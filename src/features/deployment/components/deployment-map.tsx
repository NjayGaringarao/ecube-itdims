"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Maximize, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Select } from "@/components/ui/select";
import { GRID } from "@/features/deployment/constant/deployment";
import { useMapGestures } from "@/features/deployment/hooks/use-map-gestures";
import {
  containsCell,
  fitViewport,
  gridBounds,
} from "@/features/deployment/lib/geometry";
import { focusCellBounds } from "@/features/deployment/lib/focus-cell-bounds";
import type {
  Cell,
  MapFocusCell,
  MapPlacement,
  Room,
  Viewport,
} from "@/features/deployment/lib/types";

const DeploymentCanvas = dynamic(() => import("./deployment-canvas"), {
  ssr: false,
  loading: () => (
    <Loading
      label="Loading map"
      className="pointer-events-none absolute inset-0 group-aria-busy/map:hidden"
    />
  ),
});

type Props = {
  roomId: string;
  placements: MapPlacement[];
} & (
  | {
      mode: "control";
      rooms: Room[];
      setRoom: (id: string) => void;
      openCell: (cell: Cell) => void;
      move: (id: string, cell: Cell) => void;
      loading: boolean;
      pending: boolean;
      error: string;
      reload: () => Promise<boolean>;
    }
  | {
      mode: "view";
      roomName: string;
      /** @deprecated Use focusCells to focus one or more cells. */
      highlight?: Cell;
      focusCells?: readonly MapFocusCell[];
      preview?: boolean;
    }
);

export const DeploymentMap = (props: Props) => {
  const { roomId, placements } = props;
  const control = props.mode === "control" ? props : null;
  const highlight =
    props.mode === "view" ? props.highlight ?? null : null;
  const focusCells =
    props.mode === "view" ? props.focusCells ?? [] : [];
  const loading = control?.loading ?? false;
  const pending = control?.pending ?? false;
  const error = control?.error;
  const blocked = loading || pending || !!error;
  const [views, setViews] = useState<Record<string, Viewport>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [focused, setFocused] = useState<Record<string, Cell>>({});
  const container = useRef<HTMLDivElement>(null);
  const bounds = gridBounds(placements);
  const centerOnCell = (cell: Cell, scale: number): Viewport => ({
    x: size.width / 2 - (cell.x + 0.5) * GRID.cellSize * scale,
    y: size.height / 2 - (cell.y + 0.5) * GRID.cellSize * scale,
    scale,
  });
  const focusBounds = focusCellBounds(focusCells);
  const initialView = focusBounds
    ? fitViewport(focusBounds, size.width, size.height)
    : highlight
      ? centerOnCell(highlight, 1)
      : fitViewport(bounds, size.width, size.height);
  const view = views[roomId] ?? initialView;
  const setView = (next: Viewport) =>
    setViews((current) => ({ ...current, [roomId]: next }));
  const select = (cell: Cell) => {
    setView(view);
    control?.openCell(cell);
  };
  const gestures = useMapGestures({
    container,
    view,
    setView,
    bounds,
    placements,
    onSelect: control ? select : undefined,
    onMove: control
      ? (id, cell) => {
          setView(view);
          control.move(id, cell);
        }
      : undefined,
  });
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const focus = focused[roomId] ?? null;
  const focusDescription = focusCells
    .map(
      ({ cell, label }) =>
        `${label ?? "Highlighted"} at ${cell.x}, ${cell.y}`,
    )
    .join(". ");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        ref={container}
        tabIndex={0}
        data-testid="deployment-map"
        role="region"
        aria-busy={loading || pending}
        aria-label={
          props.mode === "view"
            ? [
                `Deployment map for ${props.roomName}.`,
                highlight
                  ? `Bundle highlighted at ${highlight.x}, ${highlight.y}.`
                  : "",
                focusDescription,
                "Use arrow keys to navigate.",
              ]
                .filter(Boolean)
                .join(" ")
            : "Interactive deployment map. Use arrow keys to select a cell and Enter to open it. Escape cancels dragging."
        }
        onContextMenu={(event) => event.preventDefault()}
        className="group/map relative min-h-0 flex-1 touch-none select-none overflow-hidden bg-background outline-none"
        style={{
          cursor: blocked ? "default" : gestures.drag ? "grabbing" : "move",
        }}
        {...gestures.handlers}
        onPointerDown={(event) => {
          if (!blocked) gestures.handlers.onPointerDown(event);
        }}
        onPointerMove={(event) => {
          if (!blocked) gestures.handlers.onPointerMove(event);
        }}
        onPointerUp={(event) => {
          if (blocked) gestures.cancel();
          else gestures.handlers.onPointerUp(event);
        }}
        onKeyDown={(event) => {
          if (blocked) return;
          if (event.target !== event.currentTarget) return;
          gestures.handlers.onKeyDown(event);
          const cell = focus ?? highlight ?? focusCells[0]?.cell ?? {
            x: Math.min(bounds.maxX, Math.max(bounds.minX, 0)),
            y: Math.min(bounds.maxY, Math.max(bounds.minY, 0)),
          };
          const delta = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[event.key];
          if (delta) {
            event.preventDefault();
            const next = { x: cell.x + delta[0], y: cell.y + delta[1] };
            if (containsCell(bounds, next)) {
              setFocused((current) => ({ ...current, [roomId]: next }));
              setView(centerOnCell(next, view.scale));
            }
          }
          if (control && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            select(cell);
          }
        }}
      >
        {size.width > 0 && (
          <DeploymentCanvas
            width={size.width}
            height={size.height}
            bounds={bounds}
            view={view}
            deployments={placements}
            mode={props.mode}
            highlight={highlight}
            focusCells={focusCells}
            drag={gestures.drag}
            focused={focus}
          />
        )}

        {(loading || pending) && (
          <Loading
            label={pending ? "Saving changes" : "Loading map"}
            className="pointer-events-none absolute inset-0 bg-background/70"
          />
        )}

        {control ? (
          <>
            <div
              data-map-controls
              className="absolute left-4 top-4"
              onPointerDown={(event) => event.stopPropagation()}
              onPointerUp={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Select
                aria-label="Map room"
                size="sm"
                value={roomId}
                className="min-w-44 bg-background/30 backdrop-blur-xs"
                onChange={(event) => {
                  gestures.cancel();
                  control.setRoom(event.target.value);
                }}
              >
                {control.rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </Select>
            </div>

            <div
              data-map-controls
              className="absolute right-4 top-4"
              onPointerDown={(event) => event.stopPropagation()}
              onPointerUp={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Refresh map"
                title="Refresh map"
                disabled={pending || loading}
                className="bg-background/30 backdrop-blur-xs"
                onClick={() => {
                  gestures.cancel();
                  void control.reload();
                }}
              >
                <RefreshCw className={loading ? "motion-safe:animate-spin" : undefined} />
              </Button>
            </div>
          </>
        ) : (
          <div className="font-semibold pointer-events-none absolute left-4 top-4 rounded-md bg-background/30 backdrop-blur-xs px-2 py-1 border border-border">
            {props.mode === "view" && props.roomName}
          </div>
        )}

        <div
          data-map-controls
          hidden={props.mode === "view" && props.preview}
          className="absolute bottom-4 right-4 flex flex-row items-center gap-2"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setView(fitViewport(bounds, size.width, size.height))
              
            }
            className="bg-background/30 backdrop-blur-xs"
          >
            <Maximize />
            Zoom Out
          </Button>
         
        </div>
      </div>
    </div>
  );
};
