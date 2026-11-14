"use client";

import { createContext } from "react";
import type { SystemLog } from "@/features/system-logs/lib/types";

export type SystemLogsContextValue = {
  systemLogs: SystemLog[];
  filteredSystemLogs: SystemLog[];
  types: string[];
  query: string;
  type: string;
  sortOrder: "date-desc" | "date-asc";
  setSortOrder: (value: "date-desc" | "date-asc") => void;
  selected: SystemLog | null;
  setQuery: (value: string) => void;
  setType: (value: string) => void;
  selectSystemLog: (log: SystemLog) => void;
  clearFilters: () => void;
  close: () => void;
};

export const SystemLogsContext = createContext<SystemLogsContextValue | null>(
  null,
);
