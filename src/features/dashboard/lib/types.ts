import type { Device, DeviceType } from "@/features/devices/lib/types";
import type { Cell, MapPlacement, Room } from "@/features/deployment/lib/types";

export type DashboardDevice = Omit<Device, "bundle_id" | "remarks">;
export type DashboardBorrow = { device: DashboardDevice; counterpart: string | null };
export type AvailableDeviceCount = { type: DeviceType; count: number };
export type MyBundle = {
  id: string;
  name: string;
  devices: DashboardDevice[];
  borrowedIn: DashboardBorrow[];
  borrowedOut: DashboardBorrow[];
  deployment: {
    id: string;
    name: string;
    type: "WORKSTATION" | "NETWORK";
    room_name: string;
    coordinate_x: number;
    coordinate_y: number;
  } | null;
};

export type BundleRoomMap = {
  room: Room;
  selected: Cell & { id: string };
  placements: MapPlacement[];
};
