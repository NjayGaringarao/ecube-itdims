import type { DeviceBorrowSummary } from "@/features/shared/lib/device-borrow";
import type { DeviceStatus, DeviceType } from "@/features/devices/lib/types";
import type { RoleEnum } from "@/features/users/lib/types";

export type BundleUser = {
  id: string;
  name: string;
  username: string;
  role: RoleEnum;
  picture_file_id: string | null;
};
export type BundleDevice = {
  id: string;
  type: DeviceType;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  remarks: string | null;
  bundle_id: string | null;
  status: DeviceStatus;
  active_borrow?: DeviceBorrowSummary | null;
};
export type BundleDeployment = { id: string; name: string; type: "WORKSTATION" | "NETWORK"; room_name: string };
export type Bundle = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deployment_id: string | null;
};
export type UserBundle = {
  id: string;
  user_id: string;
  bundle_id: string;
  created_at: string;
};
export type BundleWithRelations = Bundle & {
  deployment: BundleDeployment | null;
  users: BundleUser[];
  devices: BundleDevice[];
  borrowedIn: BundleDevice[];
};
export type BundleDraft = {
  id: string;
  name: string;
  deployment_id: string | null;
  user_ids: string[];
  device_ids: string[];
  error: string;
};
