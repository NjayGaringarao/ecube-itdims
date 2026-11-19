import "server-only";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";
import type { SystemLogsFailure } from "../contracts";

export const systemLogsManager = async () => {
  const actor = await getActor();
  return actor && canManage(actor.role) ? actor : null;
};
export const systemLogsFailure = (code?: string): SystemLogsFailure =>
  code === "42501" || code === "forbidden"
    ? { ok: false, code: "forbidden", error: "Management access required." }
    : ["22023", "22P02", "22007", "22008", "invalid"].includes(code ?? "")
      ? {
          ok: false,
          code: "invalid",
          error: "Invalid system log search or cursor.",
        }
      : {
          ok: false,
          code: "read",
          error: "Unable to load system logs. Refocus the page to try again.",
        };
