import { uuidPattern } from "@/constants/regex";
import {
  isSystemLogCategory,
  systemLogCategoryTypes,
} from "../constant/system-logs";
import type { Tables } from "@/types/database";
import type {
  LogMetadataValue,
  SystemLog,
  SystemLogCategory,
  SystemLogType,
} from "./types";

export type SystemLogsSort = "date-desc" | "date-asc";
export type SystemLogsCursor = { createdAt: string; id: string };
export type SystemLogsQuery = {
  query: string;
  category: "all" | SystemLogCategory;
  sortOrder: SystemLogsSort;
  after?: SystemLogsCursor;
};
export type SystemLogsFailure = {
  ok: false;
  code: "forbidden" | "invalid" | "not-found" | "read";
  error: string;
};
export type SystemLogsPage =
  | { ok: true; logs: SystemLog[]; next: SystemLogsCursor | null }
  | SystemLogsFailure;
export type SystemLogResult = { ok: true; log: SystemLog } | SystemLogsFailure;

export const validSystemLogsQuery = (input: SystemLogsQuery) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  if (
    Object.keys(input).some(
      (key) => !["query", "category", "sortOrder", "after"].includes(key),
    )
  )
    return false;
  if (typeof input.query !== "string" || input.query.length > 120) return false;
  if (input.category !== "all" && !isSystemLogCategory(input.category))
    return false;
  if (!["date-desc", "date-asc"].includes(input.sortOrder)) return false;
  if (input.after !== undefined) {
    const cursor = input.after;
    if (
      !cursor ||
      typeof cursor !== "object" ||
      Array.isArray(cursor) ||
      Object.keys(cursor).some((key) => !["createdAt", "id"].includes(key)) ||
      typeof cursor.id !== "string" ||
      !uuidPattern.test(cursor.id) ||
      typeof cursor.createdAt !== "string" ||
      cursor.createdAt.length > 64 ||
      !Number.isFinite(Date.parse(cursor.createdAt))
    )
      return false;
  }
  return true;
};

export const systemLogTypesForQuery = (
  category: SystemLogsQuery["category"],
): SystemLogType[] | undefined =>
  category === "all" ? undefined : [...systemLogCategoryTypes[category]];

const isMetadataValue = (value: unknown): value is LogMetadataValue =>
  value === null ||
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value)) ||
  (Array.isArray(value) && value.every(isMetadataValue)) ||
  (typeof value === "object" &&
    value !== null &&
    Object.values(value).every(isMetadataValue));

export const systemLogFromRow = (row: Tables<"system_log">): SystemLog => {
  const metadata = row.metadata;
  if (
    !metadata ||
    typeof metadata !== "object" ||
    Array.isArray(metadata) ||
    !isMetadataValue(metadata)
  )
    throw new Error("Invalid system log metadata");
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    created_at: row.created_at,
    metadata: metadata as Record<string, LogMetadataValue>,
  };
};
