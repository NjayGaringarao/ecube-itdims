"use server";

import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createClient } from "@/lib/supabase/server";
import { accessFailure } from "../lib/server/action-helpers";
import type { BorrowBundle, BorrowFailure } from "../lib/types";

type BundleSearchResult = BorrowFailure | {
  ok: true;
  bundles: BorrowBundle[];
  include_unallocated: boolean;
};

export async function searchBundles(
  query: string,
  options: { include_unallocated: boolean; require_eligible_devices: boolean },
): Promise<BundleSearchResult> {
  try {
    if (!(await inventoryManager())) return accessFailure;
    if (typeof query !== "string" || query.length > 120 ||
        typeof options?.include_unallocated !== "boolean" ||
        typeof options.require_eligible_devices !== "boolean")
      return { ok: false, error: "Invalid bundle search." };

    const client = await createClient();
    const { data, error } = await client.rpc("search_bundles", {
      p_query: query,
      p_include_unallocated: options.include_unallocated,
      p_require_eligible_devices: options.require_eligible_devices,
    });
    if (error || !data) return { ok: false, error: "Unable to search bundles." };
    return { ok: true, ...data as Omit<Extract<BundleSearchResult, { ok: true }>, "ok"> };
  } catch {
    return { ok: false, error: "Unable to search bundles." };
  }
}
