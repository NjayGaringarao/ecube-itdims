export const deviceTypes = [
  "Machine",
  "Mouse",
  "Keyboard",
  "Headset",
  "Webcam",
  "Chair",
  "Network Device",
  "Other",
] as const;

export const conditionTypes = ["New", "Good", "Fair", "Poor"] as const;

export type DeviceType = (typeof deviceTypes)[number];
export const deviceStatuses = [
  "Inventory",
  "For Disposal",
  "Disposed",
] as const;
export type DeviceStatus = (typeof deviceStatuses)[number];

export type ConditionType = (typeof conditionTypes)[number];
export type Device = {
  id: string;
  type: DeviceType;
  brand: string;
  model: string;
  bundle_id: string | null;
  serial_no: string;
  condition: ConditionType;
  status: DeviceStatus;
};
export type DeviceValues = Device;
