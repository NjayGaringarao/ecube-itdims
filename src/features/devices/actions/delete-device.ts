"use server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DeviceResult } from "../lib/contracts";
import { deviceSnapshot } from "../lib/contracts";
import type { Device } from "../lib/types";
import { manager, deviceError } from "../lib/server/action-helpers";

export const deleteDevice = async (
  id: string,
  original: Device,
): Promise<DeviceResult> => {
  const actor = await manager();

  if (!actor) return { ok: false, error: "Management access required." };

  if (
    !original ||
    typeof id !== "string" ||
    original.id !== id ||
    !id.trim() ||
    id.length > 120
  )
    return { ok: false, error: "Invalid original device. Reload its details." };

  const { error } = await createAdminClient().rpc("delete_device", {
    p_actor: actor.id,
    p_id: id,
    p_original: deviceSnapshot(original),
  });

  if (error) return deviceError(error);

  revalidatePath("/devices");

  return { ok: true };
};
