"use server";

import { uuidPattern } from "@/constants/regex";
import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createClient } from "@/lib/supabase/server";
import { accessFailure } from "../lib/server/action-helpers";
import type { BorrowDevice, BorrowFailure } from "../lib/types";

export async function listBorrowableDevices(
  source: string | null,
): Promise<BorrowFailure | { ok: true; data: BorrowDevice[] }> {
  try {
    if (!(await inventoryManager())) return accessFailure;
    if (source !== null && (typeof source !== "string" || !uuidPattern.test(source)))
      return { ok: false, error: "Invalid borrow origin." };

    const client = await createClient();
    const { data, error } = await client.rpc(
      "list_borrowable_devices",
      source !== null ? { p_source: source } : {},
    );
    if (!error && Array.isArray(data)) return { ok: true, data: data as BorrowDevice[] };
  } catch {
    return { ok: false, error: "Unable to load borrowable devices." };
  }
  return { ok: false, error: "Unable to load borrowable devices." };
}
