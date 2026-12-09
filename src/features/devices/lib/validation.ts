import {
  deviceTypes,
  conditionTypes,
  deviceStatuses,
  deviceRemarksMaxLength,
} from "../constant/devices";
import type { DeviceInput } from "./contracts";
export const validateDevice = (
  input: unknown,
): {
  field: keyof DeviceInput;
  message: string;
} | null => {
  if (!input || typeof input !== "object")
    return { field: "id", message: "Enter device details." };
  const value = input as Record<string, unknown>;
  if (
    typeof value.id !== "string" ||
    !value.id.trim() ||
    value.id.trim().length > 120
  )
    return {
      field: "id",
      message: "Enter a device ID of at most 120 characters.",
    };
  for (const field of ["brand", "model", "serial_no", "remarks"] as const) {
    const text = value[field];
    const max =
      field === "brand"
        ? 100
        : field === "remarks"
          ? deviceRemarksMaxLength
          : 120;
    if (text != null && (typeof text !== "string" || text.trim().length > max))
      return {
        field,
        message: `Enter ${
          field === "serial_no"
            ? "a serial number"
            : field === "remarks"
              ? "remarks"
              : `a ${field}`
        } of at most ${max} characters, or leave it blank.`,
      };
  }
  for (const [field, allowed] of [
    ["type", deviceTypes],
    ["condition", conditionTypes],
    ["status", deviceStatuses],
  ] as const) {
    if (!(allowed as readonly unknown[]).includes(value[field]))
      return { field, message: `Select a valid device ${field}.` };
  }
  return null;
};
export const normalizedDevice = (input: DeviceInput): DeviceInput => {
  return {
    id: input.id.trim(),
    type: input.type,
    brand: input.brand?.trim() || null,
    model: input.model?.trim() || null,
    serial_no: input.serial_no?.trim() || null,
    remarks: input.remarks?.trim() || null,
    condition: input.condition,
    status: input.status,
  };
};
