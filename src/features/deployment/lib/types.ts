import type { deploymentTypes } from "@/features/deployment/constant/deployment";

export type DeploymentType = (typeof deploymentTypes)[number];
export type Cell = { x: number; y: number };
export type MapFocusCell = { cell: Cell; color?: string; label?: string };
export type Room = { id: string; name: string };
export type Deployment = { id: string; name: string; room_id: string; coordinate_x: number; coordinate_y: number; type: DeploymentType };
export type Viewport = { x: number; y: number; scale: number };
export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };


export type MapOccupancy = Pick<Deployment, "coordinate_x" | "coordinate_y" | "type">;
export type MapPlacement = MapOccupancy & {
  id: string;
  label?: { bundle: string; deployment: string; members: string };
};
