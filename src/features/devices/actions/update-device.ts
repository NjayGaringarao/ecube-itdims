"use server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DeviceInput, DeviceResult } from "../lib/contracts";
import { deviceSnapshot } from "../lib/contracts";
import type { Device } from "../lib/types";
import { validateDevice, normalizedDevice } from "../lib/validation";
import { manager, deviceError } from "../lib/server/action-helpers";
import { getDevice } from "./get-device";

export const updateDevice = async (
  id: string,
  input: DeviceInput,
  original: Device,
): Promise<DeviceResult> => {
  const actor = await manager();

  if (!actor) return { ok: false, error: "Management access required." };

  const invalid = validateDevice(input);

  if (invalid)
    return {
      ok: false,
      error: invalid.message,
      fields: { [invalid.field]: invalid.message },
    };

  if (
    !original ||
    typeof id !== "string" ||
    original.id !== id ||
    !id.trim() ||
    id.length > 120
  )
    return { ok: false, error: "Invalid original device. Reload its details." };

  const { error } = await createAdminClient().rpc("update_device", {
    p_actor: actor.id,
    p_id: id,
    p_values: normalizedDevice(input),
    p_original: deviceSnapshot(original),
  });

  if (error) return deviceError(error);

  revalidatePath("/devices");

  const saved = await getDevice(id);

  return saved.ok
    ? saved
    : {
        ok: false,
        code: "uncertain",
        error:
          "The device was saved, but its details could not be loaded. Refresh before retrying.",
      };
};
