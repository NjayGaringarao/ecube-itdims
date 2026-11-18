"use server";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";
import { createClient } from "@/lib/supabase/server";
import { myBundle, validMyBundlesQuery } from "../lib/contracts";
import { dashboardFailure } from "../lib/server/access";
import type {
  MyBundlesQuery,
  DashboardPage,
  DashboardResult,
} from "../lib/contracts";
import type { MyBundle } from "../lib/types";

export const listMyBundles = async (
  input: MyBundlesQuery,
): Promise<DashboardResult<DashboardPage<MyBundle>>> => {
  try {
    const actor = await getActor();
    if (!actor) return dashboardFailure("access");
    if (canManage(actor.role)) return dashboardFailure("role-changed");
    if (!validMyBundlesQuery(input)) return dashboardFailure("invalid");
    const client = await createClient();
    const { data, error } = await client.rpc("list_my_bundles", {
      p_after: input.after,
      p_limit: 26,
    });
    if (error) return dashboardFailure(error.code);
    const items = (data ?? []).slice(0, 25).map(myBundle);
    return {
      ok: true,
      authId: actor.auth_id,
      data: { items, next: (data?.length ?? 0) > 25 ? items.at(-1)!.id : null },
    };
  } catch {
    return dashboardFailure();
  }
};
