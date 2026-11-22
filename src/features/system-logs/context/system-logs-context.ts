"use client";

import { createContext } from "react";
import type { SystemLog } from "@/features/system-logs/lib/types";
import type { SystemLogsQuery } from "../lib/contracts";

export type SystemLogsContextValue = {
  systemLogs: SystemLog[];
  isLoading: boolean;
  isLoadingMore: boolean;
  isFailed: boolean;
  isMoreAvailable: boolean;
  loadMore: () => void;
  isDetailLoading: boolean;
  types: readonly string[];
  query: string;
  type: SystemLogsQuery["type"];
  sortOrder: SystemLogsQuery["sortOrder"];
  setSortOrder: (value: SystemLogsQuery["sortOrder"]) => void;
  selectedId: string | null;
  selected: SystemLog | null;
  setQuery: (value: string) => void;
  setType: (value: string) => void;
  selectSystemLog: (log: SystemLog) => void;
  clearFilters: () => void;
  close: () => void;
  notification: { id: number; message: string } | null;
  dismissNotification: (id: number) => void;
};

export const SystemLogsContext = createContext<SystemLogsContextValue | null>(
  null,
);
