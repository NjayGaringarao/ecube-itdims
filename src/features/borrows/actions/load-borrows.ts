"use server";

import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createClient } from "@/lib/supabase/server";
import { accessFailure } from "../lib/server/action-helpers";
import type { BorrowFailure, BorrowWorkspace } from "../lib/types";

export async function loadBorrows(): Promise<BorrowFailure | { ok: true; data: BorrowWorkspace }> {
  try {
    if (!(await inventoryManager())) return accessFailure;
    const client = await createClient();
    const { data, error } = await client.rpc("borrow_workspace");
    if (error || !data)
      return { ok: false, error: "Unable to load borrowing details. Please retry." };
    return { ok: true, data: data as unknown as BorrowWorkspace };
  } catch {
    return { ok: false, error: "Unable to load borrowing details. Please retry." };
  }
}
