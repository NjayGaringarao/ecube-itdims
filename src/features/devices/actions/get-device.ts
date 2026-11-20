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
      "id,type,brand,model,serial_no,condition,status,bundle_id,bundle:bundle!device_bundle_fk(id,name),borrows:device_borrow!device_borrow_device_fk(borrow:borrow!device_borrow_borrow_fk(receiving_bundle:bundle!borrow_receiving_bundle_id_fkey(name)))",
    )
    .eq("id", id)
    .is("borrows.resolved_at", null)
    .maybeSingle();

  if (error)
    return { ok: false, error: "Unable to load device details. Retry." };

  if (!data)
    return {
      ok: false,
      code: "not-found",
      error: "This device no longer exists.",
    };

  const { borrows, ...device } = data;
  const receiver = borrows[0]?.borrow?.receiving_bundle;
  return {
    ok: true,
    device: {
      ...device,
      currentBorrow: receiver ? { receivingBundleName: receiver.name } : undefined,
    },
  };
};
