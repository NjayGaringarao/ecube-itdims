"use server";
import { createClient } from "@/lib/supabase/server";
import { manager } from "../lib/server/action-helpers";
import type { DeviceResult } from "../lib/contracts";

export const getDevice = async (id: string): Promise<DeviceResult> => {
  if (!(await manager()))
    return { ok: false, error: "Management access required." };

  if (typeof id !== "string" || !id.trim() || id.length > 120)
    return { ok: false, error: "Invalid device ID." };

  const client = await createClient();

  const { data, error } = await client
    .from("device")
    .select(
      "id,type,brand,model,serial_no,condition,status,bundle_id,bundle:bundle!device_bundle_fk(id,name)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error)
    return { ok: false, error: "Unable to load device details. Retry." };

  if (!data)
    return {
      ok: false,
      code: "not-found",
      error: "This device no longer exists.",
    };

  return { ok: true, device: data };
};
