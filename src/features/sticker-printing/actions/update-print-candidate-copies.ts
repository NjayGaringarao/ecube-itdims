"use server";

import {
  revalidateStickerPaths,
  stickerAdmin,
  stickerFailure,
  stickerManager,
} from "../lib/server";
import type { StickerActionResult } from "../lib/types";

export async function updatePrintCandidateCopies(
  deviceId: string,
  copies: number,
): Promise<StickerActionResult<null>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    typeof deviceId !== "string" ||
    !deviceId.trim() ||
    !Number.isInteger(copies) ||
    copies < 1 ||
    copies > 10
  )
    return { ok: false, error: "Choose between 1 and 10 copies." };
  const { error } = await stickerAdmin().rpc("update_print_candidate_copies", {
    p_actor: actor.id,
    p_device: deviceId,
    p_copies: copies,
  });
  if (error) return stickerFailure(error);
  revalidateStickerPaths();
  return { ok: true, data: null };
}
