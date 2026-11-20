import { deviceTypes, type DeviceType } from "@/features/devices/lib/types";

export type BundleExportRecord = {
  id: string;
  name: string;
  users: Array<{ id: string; name: string }>;
  devices: Array<{ id: string; type: DeviceType }>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const isDeviceType = (value: unknown): value is DeviceType =>
  typeof value === "string" &&
  deviceTypes.includes(value as DeviceType);

export function parseBundleExportRecords(
  value: unknown,
): BundleExportRecord[] | null {
  if (!Array.isArray(value)) return null;

  const records: BundleExportRecord[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      !Array.isArray(item.users) ||
      !Array.isArray(item.devices)
    )
      return null;

    const users: BundleExportRecord["users"] = [];
    for (const user of item.users) {
      if (
        !isRecord(user) ||
        typeof user.id !== "string" ||
        typeof user.name !== "string"
      )
        return null;
      users.push({ id: user.id, name: user.name });
    }

    const devices: BundleExportRecord["devices"] = [];
    for (const device of item.devices) {
      if (
        !isRecord(device) ||
        typeof device.id !== "string" ||
        !isDeviceType(device.type)
      )
        return null;
      devices.push({ id: device.id, type: device.type });
    }

    records.push({ id: item.id, name: item.name, users, devices });
  }

  return records;
}
