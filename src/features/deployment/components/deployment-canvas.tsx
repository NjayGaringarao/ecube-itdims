"use client";

import { Group, Layer, Rect, Stage, Text } from "react-konva";
import { DeploymentTypeIcon } from "./deployment-type-icon";
import { GRID } from "@/features/deployment/constant/deployment";
import { visibleCells } from "@/features/deployment/lib/geometry";
import type {
  Bounds,
  Cell,
  Deployment,
  Viewport,
} from "@/features/deployment/lib/types";
import type { Bundle, BundleWithRelations } from "@/features/bundles/lib/types";
import type { DragPreview } from "@/features/deployment/hooks/use-map-gestures";

type Props = {
  width: number;
  height: number;
  bounds: Bounds;
  view: Viewport;
  deployments: Deployment[];
  bundles: (Bundle & Pick<BundleWithRelations, "users">)[];
  drag: DragPreview | null;
  focused: Cell | null;
};
const DeploymentCanvas = ({
  width,
  height,
  bounds,
  view,
  deployments,
  bundles,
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
  const bundleByDeployment = new Map(
    bundles
      .filter((bundle) => bundle.deployment_id !== null)
      .map((bundle) => [bundle.deployment_id!, bundle]),
  );
  const source = deployments.find((item) => item.id === drag?.sourceId);
  return (
    <Stage width={width} height={height} listening={false}>
      <Layer listening={false}>
        <Group x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}>
          {cells.map((cell) => {
            const deployment = occupied.get(`${cell.x},${cell.y}`);
            const bundle = deployment
              ? bundleByDeployment.get(deployment.id)
              : undefined;
            const isDropTarget =
              drag?.target.x === cell.x && drag?.target.y === cell.y;
            const isKeyboardFocused =
              focused?.x === cell.x && focused?.y === cell.y;
            return (
              <Group
                key={`${cell.x},${cell.y}`}
                x={cell.x * GRID.cellSize}
                y={cell.y * GRID.cellSize}
                opacity={deployment?.id === drag?.sourceId ? 0.45 : 1}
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
                    isDropTarget || isKeyboardFocused
                      ? "#89c7ca"
                      : deployment
                        ? "#4e8588"
                        : "#343a3a"
                  }
                  strokeWidth={isDropTarget || isKeyboardFocused ? 2 : 1}
                />
                <Text
                  x={12}
                  y={12}
                  width={GRID.cellSize - 24}
                  text={`${cell.x}, ${cell.y}`}
                  fill="#ababab"
                  fontSize={11}
                />
                {deployment && bundle ? (
                  <>
                    <DeploymentTypeIcon type={deployment.type} />
                    <Text
                      x={38}
                      y={55}
                      width={GRID.cellSize - 50}
                      height={18}
                      text={bundle.name}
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
                      text={deployment.name}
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
                        bundle.users
                          .map((user) => user.name)
                          .filter(Boolean)
                          .join(", ") ||
                        (deployment.type === "NETWORK"
                          ? "NETWORK"
                          : "WORKSTATION")
                      }
                      fill="#ababab"
                      fontSize={9}
                      wrap="none"
                      ellipsis
                    />
                  </>
                ) : (
                  <Text
                    x={12}
                    y={50}
                    width={GRID.cellSize - 24}
                    text="+"
                    align="center"
                    fill="#6f8586"
                    fontSize={42}
                  />
                )}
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
              text={bundleByDeployment.get(source.id)?.name ?? "Bundle"}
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
