"use server";

import { parseStickerPrintSnapshot } from "../lib/contracts";
import { signStickerPrint } from "../lib/print-signature";
import { stickerAdmin, stickerFailure, stickerManager } from "../lib/server";
import type { StickerActionResult, StickerPrintBatch } from "../lib/types";

export async function prepareStickerPrint(): Promise<
  StickerActionResult<StickerPrintBatch>
> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  const { data, error } = await stickerAdmin().rpc("prepare_sticker_print", {
    p_actor: actor.id,
  });
  if (error) return stickerFailure(error);
  const snapshot = parseStickerPrintSnapshot(data);
  if (!snapshot) return { ok: false, error: "Unable to read the sticker batch." };
  return {
    ok: true,
    data: { ...snapshot, signature: signStickerPrint(actor.auth_id, snapshot) },
  };
}
