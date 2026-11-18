"use server";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";
import { createClient } from "@/lib/supabase/server";
import { deviceTypes } from "@/features/devices/constant/devices";
import { dashboardFailure } from "../lib/server/access";
import type { DashboardResult } from "../lib/contracts";
import type { AvailableDeviceCount } from "../lib/types";

export const getAvailableDeviceCounts = async (): Promise<
  DashboardResult<AvailableDeviceCount[]>
> => {
  try {
    const actor = await getActor();
    if (!actor) return dashboardFailure("access");
    if (!canManage(actor.role)) return dashboardFailure("role-changed");
    const client = await createClient();
    const { data, error } = await client.rpc("available_device_counts");
    if (error) return dashboardFailure(error.code);
    const counts = deviceTypes.map((type) => {
      const value = data?.find((row) => row.type === type)?.count;
      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
      )
        throw new Error("Invalid inventory count");
      return { type, count: value };
    });
    return { ok: true, authId: actor.auth_id, data: counts };
  } catch {
    return dashboardFailure();
  }
};
