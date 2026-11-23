"use server";

import {
  revalidateStickerPaths,
  stickerAdmin,
  stickerFailure,
  stickerManager,
} from "../lib/server";
import type { StickerActionResult } from "../lib/types";

export async function removePrintCandidates(
  deviceIds: string[],
): Promise<StickerActionResult<string[]>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    !Array.isArray(deviceIds) ||
    deviceIds.length < 1 ||
    deviceIds.length > 250 ||
    new Set(deviceIds).size !== deviceIds.length ||
    deviceIds.some((id) => typeof id !== "string" || !id.trim())
  )
    return { ok: false, error: "Select distinct print candidates." };
  const { data, error } = await stickerAdmin().rpc(
    "remove_print_candidates",
    { p_actor: actor.id, p_devices: deviceIds },
  );
  if (error) return stickerFailure(error);
  revalidateStickerPaths();
  return { ok: true, data: data ?? [] };
}
