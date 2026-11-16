import "server-only";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";

export async function manager() {
  const actor = await getActor();
  return actor && canManage(actor.role) ? actor : null;
}

export function safeError(error: { code?: string; message?: string }) {
  if (error.code === "PUM01")
    return "The last active IT or Executive account cannot be disabled or have its management role removed. Activate another IT or Executive account first.";
  if (error.code === "23505")
    return "This user ID or username is already taken.";
  if (error.code === "40001")
    return "This profile changed. Reload it before saving.";
  if (error.code === "42501") return "You no longer have management access.";
  return "The operation could not be completed. Please retry.";
}
