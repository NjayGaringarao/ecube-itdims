"use server";
import { createClient } from "@/lib/supabase/server";
import { manager } from "../lib/server/action-helpers";
import { deviceTypes, deviceStatuses } from "../constant/devices";
import type { Device } from "../lib/types";
import type { DeviceQuery, DevicesPage } from "../lib/contracts";

export const listDevices = async (query: DeviceQuery): Promise<DevicesPage> => {
  if (!(await manager()))
    return { ok: false, error: "Management access required." };

  if (
    !query ||
    typeof query.query !== "string" ||
    query.query.length > 120 ||
    (query.type !== "all" &&
      !deviceTypes.includes(query.type as Device["type"])) ||
    (query.status !== "all" &&
      !deviceStatuses.includes(query.status as Device["status"])) ||
    !["all", "available", "in-use"].includes(query.availability) ||
    (query.after !== undefined &&
      (typeof query.after !== "string" || query.after.length > 120))
  )
    return { ok: false, error: "Invalid search filters." };

  const client = await createClient();

  const { data, error } = await client.rpc("list_devices", {
    p_query: query.query.trim(),
    p_type: query.type === "all" ? undefined : (query.type as Device["type"]),
    p_status:
      query.status === "all" ? undefined : (query.status as Device["status"]),
    p_availability: query.availability,
    p_after: query.after,
    p_limit: 26,
  });

  if (error)
    return { ok: false, error: "Unable to load devices. Please retry." };

  const devices = (data ?? [])
    .slice(0, 25)
    .map(({ bundle_name, ...device }) => ({
      ...device,
      bundle:
        device.bundle_id && bundle_name
          ? { id: device.bundle_id, name: bundle_name }
          : null,
    }));

  return {
    ok: true,
    devices,
    next: (data?.length ?? 0) > 25 ? devices.at(-1)!.id : null,
  };
};
