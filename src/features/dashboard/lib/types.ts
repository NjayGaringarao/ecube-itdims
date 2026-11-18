import type { Device, DeviceType } from "@/features/devices/lib/types";

export type DashboardDevice = Omit<Device, "bundle_id">;
export type AvailableDeviceCount = { type: DeviceType; count: number };
export type MyBundle = {
  id: string;
  name: string;
  devices: DashboardDevice[];
  deployment: {
    id: string;
    name: string;
    type: "WORKSTATION" | "NETWORK";
    room_name: string;
    coordinate_x: number;
    coordinate_y: number;
  } | null;
};
