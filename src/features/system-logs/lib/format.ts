import type { SystemLog } from "./types";

export const logTypeLabel = (type: string) =>
  type
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function logSummary(log: SystemLog) {
  const summary = log.metadata.summary;
  return typeof summary === "string" ? summary : logTypeLabel(log.type);
}

export function formatLogDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
