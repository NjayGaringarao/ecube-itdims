"use server";

import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createClient } from "@/lib/supabase/server";
import { accessFailure } from "../lib/server/action-helpers";
import type { ActiveBorrow, BorrowFailure } from "../lib/types";

export async function searchActiveBorrow(): Promise<BorrowFailure | { ok: true; data: ActiveBorrow[] }> {
  try {
    if (!(await inventoryManager())) return accessFailure;
    const client = await createClient();
    const { data, error } = await client.rpc("search_active_borrow");
    if (error || !data)
      return { ok: false, error: "Unable to load borrowing details. Please retry." };
    return { ok: true, data: data as unknown as ActiveBorrow[] };
  } catch {
    return { ok: false, error: "Unable to load borrowing details. Please retry." };
  }
}
