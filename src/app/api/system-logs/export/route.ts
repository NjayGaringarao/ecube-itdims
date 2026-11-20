import type { Tables } from "@/types/database";
import { systemLogsManager } from "@/features/system-logs/lib/server/access";
import { createClient } from "@/lib/supabase/server";
import { systemLogTypes } from "@/features/system-logs/constant/system-logs";
import { systemLogFromRow } from "@/features/system-logs/lib/contracts";
import { systemLogsCsv } from "@/features/system-logs/lib/csv";
import type { SystemLogType } from "@/features/system-logs/lib/types";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const dateBoundary = (value: unknown, end = false) => {
  if (value === undefined || value === "") return null;
  if (typeof value !== "string" || !datePattern.test(value)) return undefined;
  const instant = new Date(
    `${value}T${end ? "23:59:59.999" : "00:00:00.000"}+08:00`,
  );
  if (!Number.isFinite(instant.getTime())) return undefined;
  const calendarDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
  }).format(instant);
  return calendarDate === value ? instant.toISOString() : undefined;
};

export async function POST(request: Request) {
  try {
    if (!(await systemLogsManager()))
      return Response.json(
        { error: "Management access required." },
        { status: 403, headers: privateHeaders },
      );

    const input: unknown = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input))
      return Response.json(
        { error: "Invalid export filters." },
        { status: 400, headers: privateHeaders },
      );

    const values = input as Record<string, unknown>;
    if (
      Object.keys(values).some(
        (key) => !["query", "type", "sortOrder", "startDate", "endDate"].includes(key),
      ) ||
      typeof values.query !== "string" ||
      values.query.length > 120 ||
      typeof values.type !== "string" ||
      (values.type !== "all" &&
        !systemLogTypes.includes(values.type as SystemLogType)) ||
      !["date-desc", "date-asc"].includes(String(values.sortOrder))
    )
      return Response.json(
        { error: "Invalid export filters." },
        { status: 400, headers: privateHeaders },
      );

    const start = dateBoundary(values.startDate);
    const end = dateBoundary(values.endDate, true);
    if (
      start === undefined ||
      end === undefined ||
      (start && end && new Date(start) > new Date(end))
    )
      return Response.json(
        { error: "Choose a valid export date range." },
        { status: 400, headers: privateHeaders },
      );

    const client = await createClient();
    const result = await client.rpc("export_system_logs", {
      p_query: values.query.trim(),
      p_type:
        values.type === "all" ? undefined : (values.type as SystemLogType),
      p_sort: String(values.sortOrder),
      p_start: start ?? undefined,
      p_end: end ?? undefined,
      p_limit: 10001,
    });
    if (result.error || !Array.isArray(result.data))
      return Response.json(
        { error: "Unable to export system logs. Please retry." },
        { status: 500, headers: privateHeaders },
      );
    if (result.data.length > 10000)
      return Response.json(
        { error: "More than 10,000 logs match. Narrow the dates or filters." },
        { status: 413, headers: privateHeaders },
      );

    const logs = result.data.map((row) =>
      systemLogFromRow(row as Tables<"system_log">),
    );
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
    }).format(new Date());
    return new Response(systemLogsCsv(logs), {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="system-logs-${date}.csv"`,
      },
    });
  } catch {
    return Response.json(
      { error: "Unable to export system logs. Please retry." },
      { status: 500, headers: privateHeaders },
    );
  }
}
