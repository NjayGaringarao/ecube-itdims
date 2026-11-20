import { csvDocument } from "@/features/shared/utils/csv";
import type { DeviceExportRecord } from "./export-contract";

const header = [
  "Deployed",
  "Unutilized (Not bundled)",
  "For Disposal",
  "Disposed",
];

const compare = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;

export function devicesCsv(records: DeviceExportRecord[]) {
  const deployed: string[] = [];
  const unutilized: string[] = [];
  const forDisposal: string[] = [];
  const disposed: string[] = [];

  for (const device of records) {
    if (device.status === "FOR_DISPOSAL") forDisposal.push(device.id);
    else if (device.status === "DISPOSED") disposed.push(device.id);
    else if (device.bundleId) deployed.push(device.id);
    else unutilized.push(device.id);
  }

  const columns = [deployed, unutilized, forDisposal, disposed].map((column) =>
    column.sort(compare),
  );
  const rowCount = Math.max(0, ...columns.map((column) => column.length));
  const rows = Array.from({ length: rowCount }, (_, rowIndex) =>
    columns.map((column) => column[rowIndex] ?? ""),
  );

  return csvDocument([header, ...rows]);
}
