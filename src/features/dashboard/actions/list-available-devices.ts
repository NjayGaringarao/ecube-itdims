"use server";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";
import { createClient } from "@/lib/supabase/server";
import { dashboardDevice, validAvailableDevicesQuery } from "../lib/contracts";
import { dashboardFailure } from "../lib/server/access";
import type {
  AvailableDevicesQuery,
  DashboardPage,
  DashboardResult,
} from "../lib/contracts";
import type { DashboardDevice } from "../lib/types";

export const listAvailableDevices = async (
  input: AvailableDevicesQuery,
): Promise<DashboardResult<DashboardPage<DashboardDevice>>> => {
  try {
    const actor = await getActor();
    if (!actor) return dashboardFailure("access");
    if (!canManage(actor.role)) return dashboardFailure("role-changed");
    if (!validAvailableDevicesQuery(input)) return dashboardFailure("invalid");
    const client = await createClient();
    const { data, error } = await client.rpc("list_devices", {
      p_query: input.query.trim(),
      p_type: input.type,
      p_status: "INVENTORY",
      p_availability: "available",
      p_after: input.after,
      p_limit: 26,
    });
    if (error) return dashboardFailure(error.code);
    const items = (data ?? []).slice(0, 25).map(dashboardDevice);
    return {
      ok: true,
      authId: actor.auth_id,
      data: { items, next: (data?.length ?? 0) > 25 ? items.at(-1)!.id : null },
    };
  } catch {
    return dashboardFailure();
  }
};
