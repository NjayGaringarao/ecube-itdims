import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { StickerPrintBatch, StickerPrintSnapshot } from "./types";

export function signStickerPrint(
  authId: string,
  { id, items }: StickerPrintSnapshot,
) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Missing server-only SUPABASE_SECRET_KEY");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["sticker-print", authId, id, items]))
    .digest("hex");
}

export function verifyStickerPrint(authId: string, batch: StickerPrintBatch) {
  const expected = Buffer.from(signStickerPrint(authId, batch), "hex");
  const actual = Buffer.from(batch.signature, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
