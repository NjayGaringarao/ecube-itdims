"use server";

import {
  revalidateStickerPaths,
  stickerAdmin,
  stickerFailure,
  stickerManager,
} from "../lib/server";
import type { StickerActionResult } from "../lib/types";

type AddResult = { added: string[]; existing: string[] };

export async function addPrintCandidates(
  deviceIds: string[],
): Promise<StickerActionResult<AddResult>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    !Array.isArray(deviceIds) ||
    deviceIds.length < 1 ||
    deviceIds.length > 250 ||
    new Set(deviceIds).size !== deviceIds.length ||
    deviceIds.some((id) => typeof id !== "string" || !id.trim() || id !== id.trim())
  )
    return { ok: false, error: "Select distinct valid devices." };

  const { data, error } = await stickerAdmin().rpc("add_print_candidates", {
    p_actor: actor.id,
    p_devices: deviceIds,
  });
  if (error || !data) return stickerFailure(error);
  const value = data as { added?: unknown; existing?: unknown };
  if (
    !Array.isArray(value.added) ||
    !value.added.every((id) => typeof id === "string") ||
    !Array.isArray(value.existing) ||
    !value.existing.every((id) => typeof id === "string")
  )
    return { ok: false, error: "Unable to verify the added print candidates." };
  revalidateStickerPaths();
  return { ok: true, data: value as AddResult };
}
