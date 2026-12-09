import type { DeviceType } from "@/features/devices/lib/types";
import type {
  MapFocusCell,
  MapPlacement,
  Room,
} from "@/features/deployment/lib/types";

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

export type ActiveBorrowRecord = {
  group_key: string;
  source_bundle_id: string | null;
  receiving_bundle_id: string;
  source: string | null;
  receiver: string;
  devices: ActiveBorrowDevice[];
};

export type BorrowRoomMap = {
  room: Room;
  placements: MapPlacement[];
  focusCells: BorrowMapFocus[];
};

export type BorrowMapFocus = MapFocusCell & {
  color: string;
  label: string;
};

export type ActiveBorrow = ActiveBorrowRecord & {
  maps: BorrowRoomMap[];
  mapError: string | null;
};

export type BorrowBundle = { id: string; name: string; users: { name: string }[] };

export type BorrowInput = {
  id: string;
  devices: string[];
  source: string | null;
  receiving: string;
};

export type BorrowFailure = { ok: false; error: string; uncertain?: boolean };
export type BorrowMutationResult = BorrowFailure | { ok: true };
