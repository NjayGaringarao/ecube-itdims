"use server";

import { parseStickerQueuePage } from "../lib/contracts";
import { stickerAdmin, stickerFailure, stickerManager } from "../lib/server";
import type {
  StickerActionResult,
  StickerQueuePage,
} from "../lib/types";

export async function loadStickerQueue(
  query = "",
  offset = 0,
): Promise<StickerActionResult<StickerQueuePage>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    typeof query !== "string" ||
    query.length > 120 ||
    !Number.isInteger(offset) ||
    offset < 0
  )
    return { ok: false, error: "Invalid sticker queue search." };

  const { data, error } = await stickerAdmin().rpc("list_sticker_queue", {
    p_actor: actor.id,
    p_query: query.trim(),
    p_offset: offset,
    p_limit: 25,
  });
  if (error || !data) return stickerFailure(error);
  const page = parseStickerQueuePage(data);
  return page
    ? { ok: true, data: page }
    : { ok: false, error: "The sticker queue response was invalid." };
}
