import { deviceTypes } from "@/features/devices/constant/devices";
import type { Json } from "@/types/database";
import {
  stickerTemplates,
  type StickerLabel,
  type StickerPrintBatch,
  type StickerPrintSnapshot,
  type PrintCandidate,
  type PrintCandidatesPage,
} from "./types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const nullableText = (value: unknown) =>
  value === null || typeof value === "string";

const isLabel = (value: unknown): value is StickerLabel => {
  if (!isRecord(value)) return false;
  return (
    typeof value.device_id === "string" &&
    deviceTypes.includes(value.device_type as (typeof deviceTypes)[number]) &&
    ["INVENTORY", "FOR_DISPOSAL", "DISPOSED"].includes(
      String(value.device_status),
    ) &&
    nullableText(value.brand) &&
    nullableText(value.model) &&
    typeof value.bundle_name === "string" &&
    Array.isArray(value.user_names) &&
    value.user_names.every((name) => typeof name === "string") &&
    nullableText(value.user_label) &&
    stickerTemplates.includes(value.template as (typeof stickerTemplates)[number]) &&
    Number.isInteger(value.copies) &&
    Number(value.copies) >= 1 &&
    Number(value.copies) <= 10
  );
};

const isPrintCandidate = (value: unknown): value is PrintCandidate => {
  if (!isLabel(value) || !isRecord(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.added_by === "string" &&
    typeof item.added_by_name === "string" &&
    typeof item.created_at === "string" &&
    typeof item.updated_at === "string"
  );
};

export function parsePrintCandidatesPage(value: Json): PrintCandidatesPage | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  if (!value.items.every(isPrintCandidate)) return null;
  if (
    !["matching", "total"].every(
      (key) => Number.isInteger(value[key]) && Number(value[key]) >= 0,
    ) ||
    !(
      value.next === null ||
      (Number.isInteger(value.next) && Number(value.next) >= 0)
    )
  )
    return null;
  return value as unknown as PrintCandidatesPage;
}

export function parseStickerPrintSnapshot(value: unknown): StickerPrintSnapshot | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.id) ||
    !Array.isArray(value.items) ||
    value.items.length < 1 ||
    value.items.length > 250 ||
    !value.items.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.created_at === "string" &&
        typeof item.updated_at === "string" &&
        isLabel(item),
    )
  )
    return null;
  return value as unknown as StickerPrintSnapshot;
}

export function parseStickerPrintBatch(value: unknown): StickerPrintBatch | null {
  if (
    !isRecord(value) ||
    typeof value.signature !== "string" ||
    !/^[0-9a-f]{64}$/.test(value.signature)
  )
    return null;
  const snapshot = parseStickerPrintSnapshot(value);
  return snapshot && { ...snapshot, signature: value.signature };
}
