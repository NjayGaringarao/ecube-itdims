"use client";

import { useEffect, useRef, useState } from "react";
import { Group, Layer, Rect, Stage, Text } from "react-konva";
import { Maximize, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { DeploymentTypeIcon } from "./deployment-type-icon";
import { Select } from "@/components/ui/select";
import { GRID } from "@/features/deployment/constant/deployment";
import { useMapGestures } from "@/features/deployment/hooks/use-map-gestures";
import {
  containsCell,
  fitViewport,
  gridBounds,
  visibleCells,
} from "@/features/deployment/lib/geometry";
import { focusCellBounds } from "@/features/deployment/lib/focus-cell-bounds";
import type {
  Cell,
  MapFocusCell,
  MapPlacement,
  Room,
  Viewport,
} from "@/features/deployment/lib/types";
import { cn } from "@/utils/style";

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
      isBusy: boolean;
      error: string;
      reload: () => void;
    }
  | {
      mode: "view";
      roomName: string;
      focusCells?: readonly MapFocusCell[];
      preview?: boolean;
    }
);

export const DeploymentMap = (props: Props) => {
  const { roomId, placements } = props;
  const control = props.mode === "control" ? props : null;
  const focusCells = props.mode === "view" ? (props.focusCells ?? []) : [];
  const isBusy = control?.isBusy ?? false;
  const error = control?.error;
  const blocked = isBusy || !!error;
  const [views, setViews] = useState<Record<string, Viewport>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isCanvasReady, setIsCanvasReady] = useState(false);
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

  const focus = focused[roomId] ?? null;

  const cells = visibleCells(bounds, view, size.width, size.height);

  const occupied = new Map(
    placements.map((placement) => [
      `${placement.coordinate_x},${placement.coordinate_y}`,
      placement,
    ]),
  );

  const focusedCells = new Map(
    focusCells.map((item) => [`${item.cell.x},${item.cell.y}`, item]),
  );

  const dragSource = placements.find(
    (placement) => placement.id === gestures.drag?.sourceId,
  );

  const focusDescription = focusCells
    .map(
      ({ cell, label }) => `${label ?? "Highlighted"} at ${cell.x}, ${cell.y}`,
    )
    .join(". ");

  useEffect(() => {
    const element = container.current;

    if (!element) return;

    setIsCanvasReady(true);

    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (blocked || event.target !== event.currentTarget) return;

    gestures.handlers.onKeyDown(event);
    const cell = focus ??
      focusCells[0]?.cell ?? {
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
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        ref={container}
        tabIndex={0}
        data-testid="deployment-map"
        role="region"
        aria-busy={isBusy}
        aria-label={
          props.mode === "view"
            ? [
                `Deployment map for ${props.roomName}.`,
                focusDescription,
                "Use arrow keys to navigate.",
              ]
                .filter(Boolean)
                .join(" ")
            : "Interactive deployment map. Use arrow keys to select a cell and Enter to open it. Escape cancels dragging."
        }
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "group/map",
          "relative min-h-0 flex-1 overflow-hidden",
          "bg-background outline-none",
          "touch-none select-none",
        )}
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
        onKeyDown={handleKeyDown}
      >
        {isCanvasReady && size.width > 0 && size.height > 0 && (
          // Canvas
          <Stage width={size.width} height={size.height} listening={false}>
            <Layer listening={false}>
              <Group
                x={view.x}
                y={view.y}
                scaleX={view.scale}
                scaleY={view.scale}
              >
                {cells.map((cell) => {
                  const placement = occupied.get(`${cell.x},${cell.y}`);
                  const focusCell = focusedCells.get(`${cell.x},${cell.y}`);
                  const isDropTarget =
                    gestures.drag?.target.x === cell.x &&
                    gestures.drag.target.y === cell.y;
                  const isKeyboardFocused =
                    focus?.x === cell.x && focus.y === cell.y;

                  return (
                    <Group
                      key={`${cell.x},${cell.y}`}
                      x={cell.x * GRID.cellSize}
                      y={cell.y * GRID.cellSize}
                      opacity={
                        gestures.drag &&
                        placement?.id === gestures.drag.sourceId
                          ? 0.45
                          : 1
                      }
                    >
                      <Rect
                        x={3}
                        y={3}
                        width={GRID.cellSize - 6}
                        height={GRID.cellSize - 6}
                        cornerRadius={4}
                        fill={
                          isDropTarget
                            ? "#263b3c"
                            : placement
                              ? "#253233"
                              : "#1e1e1e"
                        }
                        stroke={
                          focusCell
                            ? (focusCell.color ?? "#f7cc63")
                            : isDropTarget || isKeyboardFocused
                              ? "#89c7ca"
                              : placement
                                ? "#4e8588"
                                : "#343a3a"
                        }
                        strokeWidth={
                          focusCell
                            ? Math.max(5, 2 / view.scale)
                            : isDropTarget || isKeyboardFocused
                              ? 2
                              : 1
                        }
                      />
                      <Text
                        x={12}
                        y={12}
                        width={GRID.cellSize - 24}
                        text={`${cell.x}, ${cell.y}`}
                        fill="#ababab"
                        fontSize={11}
                      />
                      {placement &&
                      (props.mode === "view" || placement.label) ? (
                        <>
                          <DeploymentTypeIcon type={placement.type} />
                          <Text
                            x={38}
                            y={55}
                            width={GRID.cellSize - 50}
                            height={18}
                            text={
                              placement.label?.bundle ??
                              (placement.type === "NETWORK"
                                ? "Network"
                                : "Workstation")
                            }
                            fontSize={14}
                            fontStyle="bold"
                            fill="#f5f5f5"
                            wrap="none"
                            ellipsis
                          />
                          <Text
                            x={38}
                            y={75}
                            width={GRID.cellSize - 50}
                            height={28}
                            text={placement.label?.deployment ?? ""}
                            fill="#b6d3d4"
                            fontSize={11}
                            ellipsis
                          />
                          <Text
                            x={12}
                            y={119}
                            width={GRID.cellSize - 24}
                            height={14}
                            text={
                              placement.label
                                ? placement.label.members || placement.type
                                : ""
                            }
                            fill="#ababab"
                            fontSize={9}
                            wrap="none"
                            ellipsis
                          />
                        </>
                      ) : props.mode === "control" ? (
                        <Text
                          x={12}
                          y={50}
                          width={GRID.cellSize - 24}
                          text="+"
                          align="center"
                          fill="#6f8586"
                          fontSize={42}
                        />
                      ) : null}
                    </Group>
                  );
                })}
              </Group>
              {gestures.drag && dragSource && (
                <Group
                  x={gestures.drag.point.x + 14}
                  y={gestures.drag.point.y - 72}
                  opacity={0.94}
                >
                  <Rect
                    width={150}
                    height={58}
                    cornerRadius={4}
                    fill="#263b3c"
                    stroke={gestures.drag.isValid ? "#89c7ca" : "#dc656b"}
                  />
                  <Text
                    x={10}
                    y={9}
                    width={130}
                    text={dragSource.label?.bundle ?? "Bundle"}
                    fill="#ffffff"
                    fontSize={12}
                  />
                  <Text
                    x={10}
                    y={34}
                    text={
                      gestures.drag.isValid
                        ? `Drop at ${gestures.drag.target.x}, ${gestures.drag.target.y}`
                        : "Outside map"
                    }
                    fill={gestures.drag.isValid ? "#b6d3d4" : "#ffafb3"}
                    fontSize={11}
                  />
                </Group>
              )}
            </Layer>
          </Stage>
        )}

        {isBusy && (
          <Loading
            label="Working"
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
                disabled={isBusy}
                className="bg-background/30 backdrop-blur-xs"
                onClick={() => {
                  gestures.cancel();
                  control.reload();
                }}
              >
                <RefreshCw
                  className={
                    "motion-safe:animate-spin"
                  }
                />
              </Button>
            </div>
          </>
        ) : (
          <div
            className={cn(
              "font-semibold pointer-events-none",
              "absolute left-4 top-4 rounded-mdpx-2 py-1 border border-border",
              "bg-background/30 backdrop-blur-xs",
            )}
          >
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
