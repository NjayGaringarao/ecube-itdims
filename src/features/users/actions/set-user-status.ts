"use server";

import type { User } from "../lib/types";
import type { UserResult } from "../lib/contracts";
import { updateUser } from "./update-user";

export async function setUserStatus(
  original: User,
  status: User["status"],
  operationId: string,
): Promise<UserResult> {
  if (!original || typeof original !== "object")
    return { ok: false, error: "Invalid user." };

  return updateUser(
    { ...original, status, password: "", operationId },
    original,
  );
}
