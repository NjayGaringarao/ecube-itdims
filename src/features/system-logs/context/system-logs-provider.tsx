"use client";

import { useState, type ReactNode } from "react";
import type { SystemLog } from "@/features/system-logs/lib/types";
import { logTypeLabel } from "@/features/system-logs/lib/format";
import { systemLogTypes } from "@/features/system-logs/constant/system-logs";
import { SystemLogsContext } from "./system-logs-context";

// Independent, read-only preview records. No actions on other pages generate these logs yet.
const initialSystemLogs: SystemLog[] = [
  {
    id: "LOG-0001",
    type: "USER_CREATED",
    created_at: "2026-11-10T00:15:00.000Z",
    title: "Created user Isabella Cruz",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "USER", id: "2026-07-0002" },
      values: { name: "Isabella Cruz", username: "icruz", role: "AGENT" },
    },
  },
  {
    id: "LOG-0002",
    type: "DEVICE_CREATED",
    created_at: "2026-11-10T01:30:00.000Z",
    title: "Registered M-0012 Hailan X6",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "DEVICE", id: "M-0012" },
      values: {
        type: "MACHINE",
        brand: "Hailan",
        model: "X6",
        serial_no: "MEWMTCWEJ09",
        condition: "GOOD",
        status: "INVENTORY",
      },
    },
  },
  {
    id: "LOG-0003",
    type: "BUNDLE_CREATED",
    created_at: "2026-11-10T02:00:00.000Z",
    title: "Created bundle W 2024-002",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "BUNDLE", id: "1" },
      values: { name: "W 2024-002" },
    },
  },
  {
    id: "LOG-0004",
    type: "USER_UPDATED",
    created_at: "2026-11-10T02:10:00.000Z",
    title: "Updated Isabella Cruz's username",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "USER", id: "2026-07-0002" },
      changes: { username: { before: "icruz", after: "isabella.cruz" } },
    },
  },
  {
    id: "LOG-0005",
    type: "BUNDLE_UPDATED",
    created_at: "2026-11-11T00:20:00.000Z",
    title: "Updated users and devices in W 2024-002",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "BUNDLE", id: "1" },
      changes: {
        users: { added: ["2024-11-0001"], removed: [] },
        devices: { added: ["M-0012"], removed: ["K-0002"] },
      },
    },
  },
  {
    id: "LOG-0006",
    type: "DEVICE_UPDATED",
    created_at: "2026-11-11T03:45:00.000Z",
    title: "Updated H-0025 device condition",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "DEVICE", id: "H-0025" },
      changes: { condition: { before: "GOOD", after: "FAIR" } },
    },
  },
  {
    id: "LOG-0007",
    type: "DEVICE_STATUS_CHANGED",
    created_at: "2026-11-12T01:00:00.000Z",
    title: "Marked H-0025 for disposal",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "DEVICE", id: "H-0025" },
      changes: { status: { before: "INVENTORY", after: "FOR_DISPOSAL" } },
    },
  },
  {
    id: "LOG-0008",
    type: "USER_DISABLED",
    created_at: "2026-11-12T02:15:00.000Z",
    title: "Disabled Gabriel Mendoza's account",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "USER", id: "2026-07-0003" },
      changes: { status: { before: "ACTIVE", after: "INACTIVE" } },
    },
  },
  {
    id: "LOG-0009",
    type: "BUNDLE_DELETED",
    created_at: "2026-11-12T03:00:00.000Z",
    title: "Deleted bundle W 2024-002",
    metadata: {
      actor: { id: "2026-07-0001", name: "Mathew Espejo" },
      entity: { type: "BUNDLE", id: "1" },
      values: { name: "W 2024-002" },
      released_device_ids: ["M-0012"],
      removed_user_ids: ["2024-11-0001"],
    },
  },
];
export function SystemLogsProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [sortOrder, setSortOrder] = useState<"date-desc" | "date-asc">("date-desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const systemLogs = [...initialSystemLogs].sort(
    (a, b) => (sortOrder === "date-desc" ? -1 : 1) * (Date.parse(a.created_at) - Date.parse(b.created_at)),
  );
  const types = [...systemLogTypes];
  const filteredSystemLogs = systemLogs.filter(
    (log) =>
      (type === "all" || log.type === type) &&
      `${log.id} ${log.title} ${log.type} ${logTypeLabel(log.type)} ${JSON.stringify(log.metadata)}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const selected = systemLogs.find((log) => log.id === selectedId) ?? null;

  return (
    <SystemLogsContext.Provider
      value={{
        systemLogs,
        filteredSystemLogs,
        types,
        query,
        type,
        sortOrder,
        setSortOrder,
        selected,
        setQuery,
        setType,
        selectSystemLog: (log) => setSelectedId(log.id),
        clearFilters: () => {
          setQuery("");
          setType("all");
          setSortOrder("date-desc");
        },
        close: () => setSelectedId(null),
      }}
    >
      {children}
    </SystemLogsContext.Provider>
  );
}
