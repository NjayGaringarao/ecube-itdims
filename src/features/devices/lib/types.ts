import {
  deviceTypes,
  conditionTypes,
  deviceStatuses,
} from "@/features/devices/constant/devices";
export { deviceTypes, conditionTypes, deviceStatuses };

export type DeviceType = (typeof deviceTypes)[number];
export type DeviceStatus = (typeof deviceStatuses)[number];

export type ConditionType = (typeof conditionTypes)[number];
export type Device = {
  id: string;
  type: DeviceType;
  brand: string | null;
  model: string | null;
  bundle_id: string | null;
  serial_no: string | null;
  remarks: string | null;
  condition: ConditionType;
  status: DeviceStatus;
};
export type DeviceValues = Device;
export type DeviceWithBundle = Device & {
  bundle: { id: string; name: string } | null;
  currentBorrow?: { receivingBundleName: string };
};
