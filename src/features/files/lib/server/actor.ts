import "server-only";

import { getActor } from "@/features/app-shell/lib/actor";
import type { FileActor } from "../types";

export const getFileActor = async (expected?: FileActor) => {
  const actor = await getActor();
  if (
    !actor ||
    (expected &&
      (actor.id !== expected.id || actor.auth_id !== expected.auth_id))
  )
    return null;
  return actor;
};
