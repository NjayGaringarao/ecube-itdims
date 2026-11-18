"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Maximize, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useDeployment } from "@/features/deployment/context/use-deployment";
import { GRID } from "@/features/deployment/constant/deployment";
import { useMapGestures } from "@/features/deployment/hooks/use-map-gestures";
import {
  containsCell,
  fitViewport,
  gridBounds,
} from "@/features/deployment/lib/geometry";
import type { Cell, Viewport } from "@/features/deployment/lib/types";
import { Label } from "@/components/ui/label";

const DeploymentCanvas = dynamic(() => import("./deployment-canvas"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <LoaderCircle aria-hidden className="size-8 animate-spin text-primary" />
      <span className="sr-only">Loading map</span>
    </div>
  ),
});

export const DeploymentMap = () => {
  const {
    state,
    roomId,
    setRoom,
    openCell,
    move,
    loading,
    pending,
    error,
    reload,
  } = useDeployment();
  const blocked = loading || pending || !!error;
  const [views, setViews] = useState<Record<string, Viewport>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [focused, setFocused] = useState<Record<string, Cell>>({});
  const container = useRef<HTMLDivElement>(null);
  const placements = state.deployments.filter(
    (item) => item.room_id === roomId,
  );
  const bounds = gridBounds(placements);
  const view = views[roomId] ?? fitViewport(bounds, size.width, size.height);
  const setView = (next: Viewport) =>
    setViews((current) => ({ ...current, [roomId]: next }));
  const select = (cell: Cell) => {
    setView(view);
    openCell(cell);
  };
  const gestures = useMapGestures({
    container,
    view,
    setView,
    bounds,
    placements,
    onSelect: select,
    onMove: (id, cell) => {
      setView(view);
      move(id, cell);
    },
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
  const center = { x: size.width / 2, y: size.height / 2 };
  const focus = focused[roomId] ?? null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        ref={container}
        tabIndex={0}
        data-testid="deployment-map"
        role="region"
        aria-busy={loading || pending}
        aria-label="Interactive deployment map. Use arrow keys to select a cell and Enter to open it. Escape cancels dragging."
        onContextMenu={(event) => event.preventDefault()}
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden bg-background outline-none"
        style={{
          cursor: blocked ? "default" : gestures.drag ? "grabbing" : "grab",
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
          const cell = focus ?? {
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
              const scale = view.scale;
              setView({
                ...view,
                x: center.x - (next.x + 0.5) * GRID.cellSize * scale,
                y: center.y - (next.y + 0.5) * GRID.cellSize * scale,
              });
            }
          }
          if (event.key === "Enter" || event.key === " ") {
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
            bundles={state.bundles.map((bundle) => ({
              ...bundle,
              users: state.users.filter((user) =>
                state.userBundles.some(
                  (link) =>
                    link.bundle_id === bundle.id && link.user_id === user.id,
                ),
              ),
            }))}
            drag={gestures.drag}
            focused={focus}
          />
        )}

        {(loading || pending) && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/70"
          >
            <LoaderCircle
              aria-hidden
              className="size-8 animate-spin text-primary"
            />
            <span className="sr-only">
              {pending ? "Saving changes" : "Loading map"}
            </span>
          </div>
        )}

        <div
          data-map-controls
          className="absolute left-4 top-4"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Select
            aria-label="Map room"
            className="w-44"
            size="sm"
            value={roomId}
            onChange={(event) => {
              gestures.cancel();
              setRoom(event.target.value);
            }}
          >
            {state.rooms.map((room) => (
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
            onClick={() => {
              gestures.cancel();
              void reload();
            }}
          >
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
        </div>

        <div
          data-map-controls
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
          >
            <Maximize />
            Fit map
          </Button>
          <div
            data-testid="map-zoom"
            className="p-2 flex flex-row items-center text-xs bg-foreground/10 rounded-md border border-border text-foreground backdrop-blur-sm"
          >
            <Search size={16} /> {Math.round(view.scale * 100)}%
          </div>
        </div>
      </div>
    </div>
  );
};
