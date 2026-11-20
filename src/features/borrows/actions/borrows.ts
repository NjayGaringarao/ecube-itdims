"use server";

import { revalidatePath } from "next/cache";
import { uuidPattern } from "@/constants/regex";
import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { type BorrowInput, type BorrowWorkspace } from "../lib/types";

type Failure = { ok: false; error: string; uncertain?: boolean };
type MutationResult = Failure | { ok: true };

const accessFailure: Failure = { ok: false, error: "Management access required." };
const uncertainFailure: Failure = {
  ok: false,
  uncertain: true,
  error: "The result could not be confirmed. Retry the same request to check it.",
};
const isUuid = (value: unknown): value is string =>
  typeof value === "string" && uuidPattern.test(value);

function mutationResult(error: { code?: string } | null): MutationResult {
  if (!error) {
    for (const path of ["/borrows", "/dashboard", "/devices", "/bundles", "/deployment"])
      revalidatePath(path);
    return { ok: true };
  }
  if (error.code === "42501") return accessFailure;
  if (error.code === "23505")
    return { ok: false, error: "A selected device already has an active borrow." };
  if (error.code === "P0002")
    return { ok: false, error: "This borrow could not be found." };
  if (["23503", "23514", "22023"].includes(error.code ?? ""))
    return { ok: false, error: "The device or receiving bundle is no longer eligible. Review the current choices." };
  return uncertainFailure;
}

export async function loadBorrows(): Promise<Failure | { ok: true; data: BorrowWorkspace }> {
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

export async function createBorrow(input: BorrowInput): Promise<MutationResult> {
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
      p_source: input.source,
      p_receiving: input.receiving,
    });
    return mutationResult(error);
  } catch {
    return uncertainFailure;
  }
}

export async function resolveBorrow(id: string): Promise<MutationResult> {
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
