"use client";

import { Group, Layer, Rect, Stage, Text } from "react-konva";
import { DeploymentTypeIcon } from "./deployment-type-icon";
import { GRID } from "@/features/deployment/constant/deployment";
import { visibleCells } from "@/features/deployment/lib/geometry";
import type {
  Bounds,
  Cell,
  MapFocusCell,
  MapPlacement,
  Viewport,
} from "@/features/deployment/lib/types";
import type { DragPreview } from "@/features/deployment/hooks/use-map-gestures";

type Props = {
  width: number;
  height: number;
  bounds: Bounds;
  view: Viewport;
  deployments: MapPlacement[];
  mode: "control" | "view";
  highlight: Cell | null;
  focusCells: readonly MapFocusCell[];
  drag: DragPreview | null;
  focused: Cell | null;
};
const DeploymentCanvas = ({
  width,
  height,
  bounds,
  view,
  deployments,
  mode,
  highlight,
  focusCells,
  drag,
  focused,
}: Props) => {
  const cells = visibleCells(bounds, view, width, height);
  const occupied = new Map(
    deployments.map((item) => [
      `${item.coordinate_x},${item.coordinate_y}`,
      item,
    ]),
  );
  const focusedCells = new Map(
    focusCells.map((item) => [
      `${item.cell.x},${item.cell.y}`,
      item,
    ]),
  );
  const source = deployments.find((item) => item.id === drag?.sourceId);
  return (
    <Stage width={width} height={height} listening={false}>
      <Layer listening={false}>
        <Group x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}>
          {cells.map((cell) => {
            const deployment = occupied.get(`${cell.x},${cell.y}`);
            const isHighlighted =
              highlight?.x === cell.x && highlight.y === cell.y;
            const focusCell = focusedCells.get(`${cell.x},${cell.y}`);
            const isDropTarget =
              drag?.target.x === cell.x && drag?.target.y === cell.y;
            const isKeyboardFocused =
              focused?.x === cell.x && focused?.y === cell.y;
            return (
              <Group
                key={`${cell.x},${cell.y}`}
                x={cell.x * GRID.cellSize}
                y={cell.y * GRID.cellSize}
                opacity={drag && deployment?.id === drag.sourceId ? 0.45 : 1}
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
                      : deployment
                        ? "#253233"
                        : "#1e1e1e"
                  }
                  stroke={
                    focusCell
                      ? focusCell.color ?? "#f7cc63"
                      : isHighlighted
                      ? "#f7cc63"
                      : isDropTarget || isKeyboardFocused
                        ? "#89c7ca"
                        : deployment
                          ? "#4e8588"
                          : "#343a3a"
                  }
                  strokeWidth={
                    focusCell || isHighlighted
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
                {deployment && (mode === "view" || deployment.label) ? (
                  <>
                    <DeploymentTypeIcon type={deployment.type} />
                    <Text
                      x={38}
                      y={55}
                      width={GRID.cellSize - 50}
                      height={18}
                      text={
                        deployment.label?.bundle ??
                        (deployment.type === "NETWORK" ? "Network" : "Workstation")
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
                      text={deployment.label?.deployment ?? ""}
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
                        deployment.label
                          ? deployment.label.members || deployment.type
                          : ""
                      }
                      fill="#ababab"
                      fontSize={9}
                      wrap="none"
                      ellipsis
                    />
                  </>
                ) : mode === "control" ? (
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
        {drag && source && (
          <Group x={drag.point.x + 14} y={drag.point.y - 72} opacity={0.94}>
            <Rect
              width={150}
              height={58}
              cornerRadius={4}
              fill="#263b3c"
              stroke={drag.isValid ? "#89c7ca" : "#dc656b"}
            />
            <Text
              x={10}
              y={9}
              width={130}
              text={source.label?.bundle ?? "Bundle"}
              fill="#ffffff"
              fontSize={12}
            />
            <Text
              x={10}
              y={34}
              text={
                drag.isValid
                  ? `Drop at ${drag.target.x}, ${drag.target.y}`
                  : "Outside map"
              }
              fill={drag.isValid ? "#b6d3d4" : "#ffafb3"}
              fontSize={11}
            />
          </Group>
        )}
      </Layer>
    </Stage>
  );
};

export default DeploymentCanvas;
