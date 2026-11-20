"use server";

import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessFailure, isUuid, mutationResult, uncertainFailure } from "../lib/server/action-helpers";
import type { BorrowMutationResult } from "../lib/types";

export async function resolveBorrow(id: string): Promise<BorrowMutationResult> {
  try {
    const actor = await inventoryManager();
    if (!actor) return accessFailure;
    if (!isUuid(id)) return { ok: false, error: "Choose an active borrow." };

    const { error } = await createAdminClient().rpc("resolve_borrow", {
      p_actor: actor.id,
      p_id: id,
    });
    return mutationResult(error);
  } catch {
    return uncertainFailure;
  }
}
