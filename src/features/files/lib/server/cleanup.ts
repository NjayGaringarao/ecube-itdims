import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getFileActor } from "./actor";
import type { FileActor } from "../types";

export const cleanFiles = async (expectedActor: FileActor) => {
  const actor = await getFileActor(expectedActor);

  if (!actor) return false;

  const admin = createAdminClient();

  const claimed = await admin.rpc("claim_file_cleanup", { p_owner: actor.id });

  if (claimed.error) return false;

  let ok = true;

  for (const task of claimed.data as unknown as {
    id: string;
    bucket: string;
    path: string;
    token: string;
  }[]) {
    const removed = await admin.storage.from(task.bucket).remove([task.path]);
    
    const finished = await admin.rpc("finish_file_cleanup", {
      p_id: task.id,
      p_token: task.token,
      p_deleted: !removed.error,
    });
    
    if (removed.error || finished.error) ok = false;
  }
  return ok;
};
