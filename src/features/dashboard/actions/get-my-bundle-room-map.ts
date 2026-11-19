"use server";

import { uuidPattern } from "@/constants/regex";
import { getActor } from "@/features/app-shell/lib/actor";
import { createClient } from "@/lib/supabase/server";
import { bundleRoomMap, type DashboardResult } from "../lib/contracts";
import { dashboardFailure } from "../lib/server/access";
import type { BundleRoomMap } from "../lib/types";

export const getMyBundleRoomMap = async (
  bundleId: string,
): Promise<DashboardResult<BundleRoomMap | null>> => {
  try {
    const actor = await getActor();
    if (!actor) return dashboardFailure("access");
    if (typeof bundleId !== "string" || !uuidPattern.test(bundleId))
      return dashboardFailure("invalid");

    const client = await createClient();
    const { data, error } = await client.rpc("get_my_bundle_room_map", {
      p_bundle_id: bundleId,
    });
    if (error?.code === "P0002")
      return { ok: true, authId: actor.auth_id, data: null };
    if (error) return dashboardFailure(error.code);
    return {
      ok: true,
      authId: actor.auth_id,
      data: data === null ? null : bundleRoomMap(data),
    };
  } catch {
    return dashboardFailure();
  }
};
