import { inventoryManager } from "@/features/shared/lib/server/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseBundleExportRecords } from "@/features/bundles/lib/export-contract";
import { bundlesCsv } from "@/features/bundles/lib/csv";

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
    const actor = await inventoryManager();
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
        (key) => !["query", "deploymentFilter"].includes(key),
      ) ||
      typeof values.query !== "string" ||
      values.query.length > 120 ||
      typeof values.deploymentFilter !== "string" ||
      !["all", "deployed", "undeployed"].includes(values.deploymentFilter)
    )
      return invalidFilters();

    const deploymentFilter = values.deploymentFilter as
      | "all"
      | "deployed"
      | "undeployed";
    const result = await createAdminClient().rpc("export_bundles", {
      p_actor: actor.id,
      p_query: values.query.trim(),
      p_filter: deploymentFilter,
      p_limit: 10001,
    });
    if (result.error) {
      const forbidden = result.error.code === "42501";
      return Response.json(
        {
          error: forbidden
            ? "Management access required."
            : "Unable to export bundles. Please retry.",
        },
        { status: forbidden ? 403 : 500, headers: privateHeaders },
      );
    }

    const records = parseBundleExportRecords(result.data);
    if (!records)
      return Response.json(
        { error: "Unable to export bundles. Please retry." },
        { status: 500, headers: privateHeaders },
      );
    if (records.length > 10000)
      return Response.json(
        { error: "More than 10,000 bundles match. Narrow the filters." },
        { status: 413, headers: privateHeaders },
      );

    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
    }).format(new Date());
    const csv = bundlesCsv(records);
    const auditClient = await createClient();
    const { error: auditError } = await auditClient.rpc(
      "record_inventory_export",
      {
        p_entity: "bundles",
        p_record_count: records.length,
        p_search_applied: values.query.trim().length > 0,
        p_filters: { deploymentFilter },
      },
    );
    if (auditError)
      return Response.json(
        { error: "Unable to record the export. Please retry." },
        { status: 500, headers: privateHeaders },
      );

    return new Response(csv, {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bundles-${date}.csv"`,
      },
    });
  } catch {
    return Response.json(
      { error: "Unable to export bundles. Please retry." },
      { status: 500, headers: privateHeaders },
    );
  }
}
