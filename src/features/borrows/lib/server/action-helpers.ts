import "server-only";

import { revalidatePath } from "next/cache";
import { uuidPattern } from "@/constants/regex";
import type { BorrowFailure, BorrowMutationResult } from "../types";

export const accessFailure: BorrowFailure = { ok: false, error: "Management access required." };
export const uncertainFailure: BorrowFailure = {
  ok: false,
  uncertain: true,
  error: "The result could not be confirmed. Retry the same request to check it.",
};
export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && uuidPattern.test(value);

export function mutationResult(error: { code?: string } | null): BorrowMutationResult {
  if (!error) {
    for (const path of ["/borrows", "/dashboard", "/devices", "/bundles", "/deployment"])
      revalidatePath(path);
    return { ok: true };
  }
  if (error.code === "42501") return accessFailure;
  if (error.code === "23505")
    return { ok: false, error: "A selected device already has an active borrow." };
  if (error.code === "P0002")
    return { ok: false, error: "This borrow could not be found." };
  if (["23503", "23514", "22023"].includes(error.code ?? ""))
    return { ok: false, error: "The device or receiving bundle is no longer eligible. Review the current choices." };
  return uncertainFailure;
}
