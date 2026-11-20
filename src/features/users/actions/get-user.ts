"use server";

import { createClient } from "@/lib/supabase/server";
import type { UserProfileRecord } from "../lib/types";
import { manager } from "../lib/server/action-helpers";

export async function getUser(
  id: string,
): Promise<{ ok: true; user: UserProfileRecord } | { ok: false; error: string }> {
  if (!(await manager()))
    return { ok: false, error: "Management access required." };

  if (typeof id !== "string" || id.length > 120)
    return { ok: false, error: "Invalid user ID." };

  const client = await createClient();

  const { data, error } = await client.rpc("list_users", {
    p_id: id,
    p_limit: 1,
  });

  if (error || !data?.[0])
    return { ok: false, error: "Unable to load this user. Please retry." };

  return { ok: true, user: data[0] };
}
