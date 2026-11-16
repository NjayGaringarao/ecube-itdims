"use server";

import { createClient } from "@/lib/supabase/server";
import { userRoles, userStatuses } from "../constant/users";
import type { User } from "../lib/types";
import type { UsersPage, UsersQuery } from "../lib/contracts";
import { manager } from "../lib/server/action-helpers";

export async function listUsers(query: UsersQuery): Promise<UsersPage> {
  if (!(await manager()))
    return { ok: false, error: "Management access required." };

  if (
    !query ||
    typeof query.query !== "string" ||
    query.query.length > 120 ||
    (query.role !== "all" && !userRoles.includes(query.role as User["role"])) ||
    (query.status !== "all" &&
      !userStatuses.includes(query.status as User["status"])) ||
    (query.after !== undefined &&
      (typeof query.after !== "string" || query.after.length > 120))
  ) {
    return { ok: false, error: "Invalid search filters." };
  }

  const client = await createClient();

  const { data, error } = await client.rpc("list_managed_users", {
    p_query: query.query.trim(),
    p_role: query.role === "all" ? undefined : (query.role as User["role"]),
    p_status:
      query.status === "all" ? undefined : (query.status as User["status"]),
    p_after: query.after,
    p_limit: 26,
  });

  if (error) return { ok: false, error: "Unable to load users. Please retry." };

  const users = (data ?? []).slice(0, 25);

  return {
    ok: true,
    users,
    next: (data?.length ?? 0) > 25 ? users.at(-1)!.id : null,
  };
}
