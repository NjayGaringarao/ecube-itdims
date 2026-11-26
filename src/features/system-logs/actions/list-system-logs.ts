"use server";
import { createClient } from "@/lib/supabase/server";
import { systemLogsManager, systemLogsFailure } from "../lib/server/access";
import {
  systemLogFromRow,
  systemLogTypesForQuery,
  validSystemLogsQuery,
} from "../lib/contracts";
import type { SystemLogsPage, SystemLogsQuery } from "../lib/contracts";

export const listSystemLogs = async (
  input: SystemLogsQuery,
): Promise<SystemLogsPage> => {
  try {
    if (!(await systemLogsManager())) return systemLogsFailure("forbidden");
    if (!validSystemLogsQuery(input)) return systemLogsFailure("invalid");
    const client = await createClient();
    const { data, error } = await client.rpc("list_system_logs", {
      p_query: input.query.trim(),
      p_types: systemLogTypesForQuery(input.category),
      p_sort: input.sortOrder,
      p_after_at: input.after?.createdAt,
      p_after_id: input.after?.id,
      p_limit: 26,
    });
    if (error) return systemLogsFailure(error.code);
    const logs = (data ?? []).slice(0, 25).map(systemLogFromRow);
    const last = logs.at(-1);
    return {
      ok: true,
      logs,
      next:
        (data?.length ?? 0) > 25 && last
          ? { createdAt: last.created_at, id: last.id }
          : null,
    };
  } catch {
    return systemLogsFailure();
  }
};
