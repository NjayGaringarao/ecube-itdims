"use server";

import { parsePrintCandidatesPage } from "../lib/contracts";
import { stickerAdmin, stickerFailure, stickerManager } from "../lib/server";
import type {
  StickerActionResult,
  PrintCandidatesPage,
} from "../lib/types";

export async function loadPrintCandidates(
  query = "",
  offset = 0,
): Promise<StickerActionResult<PrintCandidatesPage>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    typeof query !== "string" ||
    query.length > 120 ||
    !Number.isInteger(offset) ||
    offset < 0
  )
    return { ok: false, error: "Invalid print candidate search." };

  const { data, error } = await stickerAdmin().rpc("list_print_candidates", {
    p_actor: actor.id,
    p_query: query.trim(),
    p_offset: offset,
    p_limit: 25,
  });
  if (error || !data) return stickerFailure(error);
  const page = parsePrintCandidatesPage(data);
  return page
    ? { ok: true, data: page }
    : { ok: false, error: "Unable to read print candidates." };
}
