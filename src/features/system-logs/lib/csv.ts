import { formatLogDateForExport } from "./format";
import { interpretSystemLog } from "./interpret";
import { logTypeLabel } from "./format";
import type { SystemLog } from "./types";
import { csvDocument } from "@/features/shared/utils/csv";

export function systemLogsCsv(logs: SystemLog[]) {
  const header = [
    "Date and time",
    "Event type",
    "Summary",
    "Details",
    "Actor",
    "Source",
    "Target ID",
    "Operation ID",
    "System log ID",
  ];
  const rows = logs.map((log) => {
    const interpreted = interpretSystemLog(log);
    return [
      formatLogDateForExport(log.created_at),
      logTypeLabel(log.type),
      interpreted.summary.replace(/`/g, ""),
      interpreted.details.join("\n").replace(/`/g, ""),
      interpreted.actor.replace(/`/g, ""),
      interpreted.source,
      interpreted.targetId ?? "",
      interpreted.operationId ?? "",
      log.id,
    ];
  });
  return csvDocument([header, ...rows]);
}
