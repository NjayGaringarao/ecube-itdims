import type { DeviceType } from "@/features/devices/lib/types";

export type BorrowDevice = {
  id: string;
  type: DeviceType;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  bundle_id: string | null;
  bundle_name: string | null;
};

export type ActiveBorrowDevice = Omit<BorrowDevice, "bundle_id" | "bundle_name"> & {
  borrow_device_id: string;
  created_at: string;
};

export type ActiveBorrow = {
  id: string;
  source: string | null;
  receiver: string;
  devices: ActiveBorrowDevice[];
};

export type BorrowWorkspace = {
  devices: BorrowDevice[];
  bundles: { id: string; name: string; users: { name: string }[] }[];
  active: ActiveBorrow[];
};

export type BorrowInput = {
  id: string;
  devices: string[];
  source: string | null;
  receiving: string;
};

export type BorrowFailure = { ok: false; error: string; uncertain?: boolean };
export type BorrowMutationResult = BorrowFailure | { ok: true };
