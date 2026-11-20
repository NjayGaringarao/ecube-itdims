import { deviceStatuses } from "@/features/devices/constant/devices";
import type { DeviceStatus } from "./types";

export type DeviceExportRecord = {
  id: string;
  status: DeviceStatus;
  bundleId: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const isDeviceStatus = (value: unknown): value is DeviceStatus =>
  typeof value === "string" &&
  deviceStatuses.includes(value as DeviceStatus);

export function parseDeviceExportRecords(
  value: unknown,
): DeviceExportRecord[] | null {
  if (!Array.isArray(value)) return null;

  const records: DeviceExportRecord[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      !isDeviceStatus(item.status) ||
      (item.bundle_id !== null && typeof item.bundle_id !== "string")
    )
      return null;
    records.push({
      id: item.id,
      status: item.status,
      bundleId: item.bundle_id,
    });
  }

  return records;
}
