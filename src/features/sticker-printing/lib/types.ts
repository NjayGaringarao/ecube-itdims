import type { DeviceStatus, DeviceType } from "@/features/devices/lib/types";

export const stickerTemplates = ["SURFACE", "WIRE"] as const;
export type StickerTemplate = (typeof stickerTemplates)[number];

export type StickerQueueItem = {
  device_id: string;
  device_type: DeviceType;
  device_status: DeviceStatus;
  brand: string | null;
  model: string | null;
  bundle_name: string;
  user_names: string[];
  user_label: string | null;
  template: StickerTemplate;
  copies: number;
  added_by: string;
  added_by_name: string;
  created_at: string;
  updated_at: string;
};

export type StickerLabel = Pick<
  StickerQueueItem,
  | "device_id"
  | "device_type"
  | "device_status"
  | "brand"
  | "model"
  | "bundle_name"
  | "user_names"
  | "user_label"
  | "template"
  | "copies"
>;

export type StickerQueuePage = {
  items: StickerQueueItem[];
  matching: number;
  total: number;
  next: number | null;
};

export type StickerPrintSnapshot = {
  id: string;
  items: (StickerLabel & Pick<StickerQueueItem, "created_at" | "updated_at">)[];
};

export type StickerPrintBatch = StickerPrintSnapshot & { signature: string };

export type StickerActionFailure = {
  ok: false;
  error: string;
  uncertain?: boolean;
};

export type StickerActionSuccess<T> = { ok: true; data: T };
export type StickerActionResult<T> =
  | StickerActionSuccess<T>
  | StickerActionFailure;
