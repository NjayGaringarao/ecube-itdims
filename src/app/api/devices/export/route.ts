import { deviceStatuses, deviceTypes } from "@/features/devices/constant/devices";
import { manager } from "@/features/devices/lib/server/action-helpers";
import { parseDeviceExportRecords } from "@/features/devices/lib/export-contract";
import { devicesCsv } from "@/features/devices/lib/csv";
import type { DeviceStatus, DeviceType } from "@/features/devices/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const invalidFilters = () =>
  Response.json(
    { error: "Invalid export filters." },
    { status: 400, headers: privateHeaders },
  );

export async function POST(request: Request) {
  try {
    const actor = await manager();
    if (!actor)
      return Response.json(
        { error: "Management access required." },
        { status: 403, headers: privateHeaders },
      );

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return invalidFilters();
    }
    if (!input || typeof input !== "object" || Array.isArray(input))
      return invalidFilters();

    const values = input as Record<string, unknown>;
    if (
      Object.keys(values).some(
        (key) => !["query", "type", "status", "availability"].includes(key),
      ) ||
      typeof values.query !== "string" ||
      values.query.length > 120 ||
      typeof values.type !== "string" ||
      (values.type !== "all" &&
        !deviceTypes.includes(values.type as DeviceType)) ||
      typeof values.status !== "string" ||
      (values.status !== "all" &&
        !deviceStatuses.includes(values.status as DeviceStatus)) ||
      typeof values.availability !== "string" ||
      !["all", "available", "in-use"].includes(values.availability)
    )
      return invalidFilters();

    const result = await createAdminClient().rpc("export_devices", {
      p_actor: actor.id,
      p_query: values.query.trim(),
      p_type: values.type === "all" ? undefined : (values.type as DeviceType),
      p_status:
        values.status === "all"
          ? undefined
          : (values.status as DeviceStatus),
      p_availability: values.availability,
      p_limit: 10001,
    });
    if (result.error) {
      const forbidden = result.error.code === "42501";
      return Response.json(
        {
          error: forbidden
            ? "Management access required."
            : "Unable to export devices. Please retry.",
        },
        { status: forbidden ? 403 : 500, headers: privateHeaders },
      );
    }

    const records = parseDeviceExportRecords(result.data);
    if (!records)
      return Response.json(
        { error: "Unable to export devices. Please retry." },
        { status: 500, headers: privateHeaders },
      );
    if (records.length > 10000)
      return Response.json(
        { error: "More than 10,000 devices match. Narrow the filters." },
        { status: 413, headers: privateHeaders },
      );

    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
    }).format(new Date());
    return new Response(devicesCsv(records), {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="devices-${date}.csv"`,
      },
    });
  } catch {
    return Response.json(
      { error: "Unable to export devices. Please retry." },
      { status: 500, headers: privateHeaders },
    );
  }
}
