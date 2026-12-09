import "server-only";
import type { DeviceResult } from "../contracts";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";

export const manager = async () => {
  const actor = await getActor();
  return actor && canManage(actor.role) ? actor : null;
};

export const deviceError = (error: {
  code?: string;
  message?: string;
}): DeviceResult => {
  if (error.code === "23503" && error.message?.includes("device_borrow_"))
    return { ok: false, error: "This device has an active borrow and cannot be deleted." };
  if (error.code === "23514" && error.message?.startsWith("Return this device"))
    return { ok: false, error: "Return this device before changing its allocation or status." };
  if (error.code === "23505") {
    const serial = error.message?.includes("serial");
    const field = serial ? "serial_no" : "id";
    const message = serial
      ? "This serial number is already registered."
      : "This device ID is already taken.";
    return { ok: false, error: message, fields: { [field]: message } };
  }
  if (error.code === "40001")
    return {
      ok: false,
      code: "stale",
      error: "This device changed. Reload its details before retrying.",
    };
  if (error.code === "P0002")
    return {
      ok: false,
      code: "not-found",
      error: "This device no longer exists. Refresh the list.",
    };
  if (error.code === "42501")
    return { ok: false, error: "Management access required." };
  if (
    error.code === "22023" ||
    error.code === "22P02" ||
    error.code === "23514"
  )
    return {
      ok: false,
      error: "Invalid device details. Check the fields and retry.",
    };
  return {
    ok: false,
    code: "uncertain",
    error:
      "The result could not be confirmed. Reload the device and list before retrying.",
  };
};
