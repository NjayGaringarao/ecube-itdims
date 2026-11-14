"use client";

import { useContext } from "react";
import { SystemLogsContext } from "./system-logs-context";

export function useSystemLogs() {
  const context = useContext(SystemLogsContext);
  if (!context)
    throw new Error("useSystemLogs must be used within SystemLogsProvider.");
  return context;
}
