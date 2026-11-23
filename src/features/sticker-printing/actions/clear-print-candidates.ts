"use server";

import {
  revalidateStickerPaths,
  stickerAdmin,
  stickerFailure,
  stickerManager,
} from "../lib/server";
import type { StickerActionResult } from "../lib/types";

export async function clearPrintCandidates(): Promise<StickerActionResult<number>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };

  const { data, error } = await stickerAdmin().rpc("clear_print_candidates", {
    p_actor: actor.id,
  });
  if (error || data === null) return stickerFailure(error);
  revalidateStickerPaths();
  return { ok: true, data };
}
