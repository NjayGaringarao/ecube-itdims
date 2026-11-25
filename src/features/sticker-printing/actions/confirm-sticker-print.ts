"use server";

import { parseStickerPrintBatch } from "../lib/contracts";
import { verifyStickerPrint } from "../lib/print-signature";
import {
  revalidateStickerPaths,
  stickerAdmin,
  stickerFailure,
  stickerManager,
} from "../lib/server";
import type { StickerActionResult } from "../lib/types";

export async function confirmStickerPrint(
  value: unknown,
): Promise<StickerActionResult<null>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  const batch = parseStickerPrintBatch(value);
  if (!batch || !verifyStickerPrint(actor.auth_id, batch))
    return { ok: false, error: "This sticker batch could not be verified." };

  const { error } = await stickerAdmin().rpc("confirm_sticker_print", {
    p_actor: actor.id,
    p_batch: batch.id,
    p_items: batch.items,
  });
  if (error) return stickerFailure(error);
  revalidateStickerPaths();
  return { ok: true, data: null };
}
