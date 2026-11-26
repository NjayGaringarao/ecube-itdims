"use server";

import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessFailure, isUuid, mutationResult, uncertainFailure } from "../lib/server/action-helpers";
import type { BorrowInput, BorrowMutationResult } from "../lib/types";

export async function createBorrow(input: BorrowInput): Promise<BorrowMutationResult> {
  try {
    const actor = await inventoryManager();
    if (!actor) return accessFailure;
    if (
      !input || !isUuid(input.id) ||
      !Array.isArray(input.devices) || !input.devices.length ||
      !input.devices.every((id) => typeof id === "string" && !!id.trim()) ||
      new Set(input.devices).size !== input.devices.length ||
      (input.source !== null && !isUuid(input.source)) ||
      !isUuid(input.receiving) || input.source === input.receiving
    ) return { ok: false, error: "Choose devices from one source and a different receiving bundle." };

    const { error } = await createAdminClient().rpc("create_borrow", {
      p_actor: actor.id,
      p_id: input.id,
      p_devices: input.devices,
      p_receiving: input.receiving,
      ...(input.source !== null ? { p_source: input.source } : {}),
    });
    return mutationResult(error);
  } catch {
    return uncertainFailure;
  }
}
