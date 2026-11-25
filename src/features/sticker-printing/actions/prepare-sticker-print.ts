"use server";

import { randomUUID } from "node:crypto";
import { signStickerPrint } from "../lib/print-signature";
import { readPrintCandidates, stickerManager } from "../lib/server";
import type {
  StickerActionResult,
  StickerPrintBatch,
  StickerPrintSnapshot,
} from "../lib/types";

export async function prepareStickerPrint(): Promise<
  StickerActionResult<StickerPrintBatch>
> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  const result = await readPrintCandidates(actor.id);
  if (!result.ok) return result;
  const { items, total } = result.data;
  if (total === 0) return { ok: false, error: "There are no print candidates" };
  if (items.length !== total)
    return { ok: false, error: "Unable to read the complete sticker batch." };

  const snapshot: StickerPrintSnapshot = {
    id: randomUUID(),
    items: items.toSorted((left, right) =>
      left.device_id.localeCompare(right.device_id, "en"),
    ),
  };
  return {
    ok: true,
    data: { ...snapshot, signature: signStickerPrint(actor.auth_id, snapshot) },
  };
}
