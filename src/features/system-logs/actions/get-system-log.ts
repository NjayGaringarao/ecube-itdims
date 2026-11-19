"use server";
import { uuidPattern } from "@/constants/regex";
import { createClient } from "@/lib/supabase/server";
import { systemLogsManager, systemLogsFailure } from "../lib/server/access";
import { systemLogFromRow } from "../lib/contracts";
import type { SystemLogResult } from "../lib/contracts";

export const getSystemLog = async (id: string): Promise<SystemLogResult> => {
  try {
    if (!(await systemLogsManager())) return systemLogsFailure("forbidden");
    if (typeof id !== "string" || !uuidPattern.test(id))
      return systemLogsFailure("invalid");
    const client = await createClient();
    const { data, error } = await client
      .from("system_log")
      .select("id,title,type,metadata,created_at")
      .eq("id", id)
      .maybeSingle();
    if (error) return systemLogsFailure(error.code);
    if (!data)
      return {
        ok: false,
        code: "not-found",
        error: "This system log is unavailable.",
      };
    return { ok: true, log: systemLogFromRow(data) };
  } catch {
    return systemLogsFailure();
  }
};
