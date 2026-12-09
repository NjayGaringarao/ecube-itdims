import { uuidPattern } from "@/constants/regex";
import { deviceTypes } from "@/features/devices/constant/devices";
import type {
  ActiveBorrowDevice,
  ActiveBorrowRecord,
} from "./types";

type RecordValue = Record<string, unknown>;

const record = (value: unknown): RecordValue => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid active borrow record");
  return value as RecordValue;
};

const text = (value: unknown): string => {
  if (typeof value !== "string") throw new Error("Invalid active borrow text");
  return value;
};

const identifier = (value: unknown): string => {
  const id = text(value);
  if (!uuidPattern.test(id)) throw new Error("Invalid active borrow identifier");
  return id;
};

const nullableText = (value: unknown): string | null =>
  value === null ? null : text(value);

const nullableIdentifier = (value: unknown): string | null =>
  value === null ? null : identifier(value);

function activeBorrowDevice(value: unknown): ActiveBorrowDevice {
  const row = record(value);
  const type = deviceTypes.find((candidate) => candidate === row.type);
  if (!type) throw new Error("Invalid borrowed device type");
  return {
    id: text(row.id),
    type,
    brand: nullableText(row.brand),
    model: nullableText(row.model),
    serial_no: nullableText(row.serial_no),
    borrow_device_id: identifier(row.borrow_device_id),
    created_at: text(row.created_at),
  };
}

export function activeBorrows(value: unknown): ActiveBorrowRecord[] {
  if (!Array.isArray(value)) throw new Error("Invalid active borrow list");
  return value.map((input) => {
    const row = record(input);
    if (!Array.isArray(row.devices))
      throw new Error("Invalid active borrow devices");

    const sourceBundleId = nullableIdentifier(row.source_bundle_id);
    const receivingBundleId = identifier(row.receiving_bundle_id);
    const source = nullableText(row.source);
    if ((sourceBundleId === null) !== (source === null))
      throw new Error("Invalid active borrow source");
    const expectedGroupKey = `${sourceBundleId ?? "inventory"}:${receivingBundleId}`;
    if (row.group_key !== expectedGroupKey)
      throw new Error("Invalid active borrow group key");

    return {
      group_key: expectedGroupKey,
      source_bundle_id: sourceBundleId,
      receiving_bundle_id: receivingBundleId,
      source,
      receiver: text(row.receiver),
      devices: row.devices.map(activeBorrowDevice),
    };
  });
}
