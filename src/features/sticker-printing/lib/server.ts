import "server-only";
import { revalidatePath } from "next/cache";
import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import type { StickerActionFailure } from "./types";

export async function stickerManager() {
  return inventoryManager();
}

export const stickerFailure = (error: {
  code?: string;
  message?: string;
} | null): StickerActionFailure => {
  if (error?.code === "42501")
    return { ok: false, error: "Management access required." };
  if (error?.code === "40001")
    return {
      ok: false,
      error: "The print candidates changed. Refresh and review before retrying.",
    };
  if (error?.code === "P0002")
    return { ok: false, error: error.message || "Print candidate not found." };
  if (["22023", "23514", "23503"].includes(error?.code ?? ""))
    return { ok: false, error: error?.message || "Invalid sticker request." };
  return {
    ok: false,
    error: "The result could not be confirmed. Refresh before retrying.",
    uncertain: true,
  };
};

export function stickerAdmin() {
  return createAdminClient();
}

export function revalidateStickerPaths() {
  revalidatePath("/sticker-printing");
  revalidatePath("/devices");
  revalidatePath("/bundles");
  revalidatePath("/system-logs");
}
