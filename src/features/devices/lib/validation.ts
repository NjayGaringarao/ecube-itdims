import {
  deviceTypes,
  conditionTypes,
  deviceStatuses,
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
  for (const field of ["id", "brand", "model", "serial_no"] as const) {
    const text = value[field];
    const max = field === "brand" ? 100 : 120;
    if (typeof text !== "string" || !text.trim() || text.trim().length > max)
      return {
        field,
        message: `Enter ${field === "serial_no" ? "a serial number" : field === "id" ? "a device ID" : `a ${field}`} of at most ${max} characters.`,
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
    brand: input.brand.trim(),
    model: input.model.trim(),
    serial_no: input.serial_no.trim(),
    condition: input.condition,
    status: input.status,
  };
};
