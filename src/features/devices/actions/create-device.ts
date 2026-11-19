"use server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DeviceInput, DeviceResult } from "../lib/contracts";
import { validateDevice, normalizedDevice } from "../lib/validation";
import { manager, deviceError } from "../lib/server/action-helpers";
import { getDevice } from "./get-device";

export const createDevice = async (
  input: DeviceInput,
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

  const { error } = await createAdminClient().rpc("create_device", {
    p_actor: actor.id,
    p_values: normalizedDevice(input),
  });

  if (error) return deviceError(error);

  revalidatePath("/devices");

  const saved = await getDevice(input.id.trim());

  return saved.ok
    ? saved
    : {
        ok: false,
        code: "uncertain",
        error:
          "The device was saved, but its details could not be loaded. Refresh before retrying.",
      };
};
