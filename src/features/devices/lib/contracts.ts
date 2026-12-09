import type { Device, DeviceWithBundle } from "./types";
export type DeviceInput = Omit<Device, "bundle_id">;
export type DeviceQuery = {
  query: string;
  type: string;
  status: string;
  availability: "all" | "available" | "in-use";
  after?: string;
};
export type DeviceResult =
  | {
      ok: true;
      device?: DeviceWithBundle;
    }
  | {
      ok: false;
      error: string;
      fields?: Partial<Record<keyof DeviceInput, string>>;
      code?: "stale" | "not-found" | "uncertain";
    };
export type DevicesPage =
  | {
      ok: true;
      devices: DeviceWithBundle[];
      next: string | null;
    }
  | {
      ok: false;
      error: string;
    };
// Explicit projections keep joined/draft properties out of writes and concurrency snapshots.
export const deviceInput = (device: DeviceInput): DeviceInput => {
  return {
    id: device.id,
    type: device.type,
    brand: device.brand,
    model: device.model,
    serial_no: device.serial_no,
    remarks: device.remarks,
    condition: device.condition,
    status: device.status,
  };
};
export const deviceSnapshot = (device: Device): Device => {
  return { ...deviceInput(device), bundle_id: device.bundle_id };
};
