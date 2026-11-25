"use server";

import { readPrintCandidates, stickerManager } from "../lib/server";
import type {
  StickerActionResult,
  PrintCandidatesPage,
} from "../lib/types";

export async function loadPrintCandidates(
  query = "",
): Promise<StickerActionResult<PrintCandidatesPage>> {
  const actor = await stickerManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    typeof query !== "string" ||
    query.length > 120
  )
    return { ok: false, error: "Invalid print candidate search." };

  return readPrintCandidates(actor.id, query.trim());
}
