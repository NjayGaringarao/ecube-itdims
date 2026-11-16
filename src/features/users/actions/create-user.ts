"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserInput, UserResult } from "../lib/contracts";
import { validateUser } from "../lib/validation";
import { manager, safeError } from "../lib/server/action-helpers";
import { getUser } from "./get-user";

export async function createUser(input: UserInput): Promise<UserResult> {
  const actor = await manager();

  if (!actor) return { ok: false, error: "Management access required." };

  const invalid = validateUser(input, true);

  if (invalid)
    return {
      ok: false,
      error: invalid.message,
      fields: invalid.field ? { [invalid.field]: invalid.message } : undefined,
    };

  const values = {
    id: input.id.trim(),
    name: input.name.trim(),
    username: input.username.trim().toLowerCase(),
    role: input.role,
    status: input.status,
  };

  const admin = createAdminClient();

  const recovered = await admin.rpc("recover_user_provision", {
    p_actor: actor.id,
    p_operation: input.operationId,
  });

  if (recovered.error) return { ok: false, error: safeError(recovered.error) };

  let authId: string | null = recovered.data;

  if (!authId) {
    const existing = await admin
      .from("user")
      .select("id")
      .eq("id", values.id)
      .maybeSingle();

    if (existing.error)
      return { ok: false, error: "Unable to verify the user ID. Retry." };

    if (existing.data)
      return {
        ok: false,
        error: "This user ID is already taken.",
        fields: { id: "Already taken" },
      };

    const created = await admin.auth.admin.createUser({
      email: `${values.username}@gmail.com`,
      password: input.password,
      email_confirm: true,
      app_metadata: {
        users_operation: input.operationId,
        users_actor: actor.id,
      },
    });

    authId = created.data.user?.id ?? null;

    if (!authId) {
      const retry = await admin.rpc("recover_user_provision", {
        p_actor: actor.id,
        p_operation: input.operationId,
      });

      authId = retry.data;

      if (!authId)
        return {
          ok: false,
          error:
            created.error?.code === "email_exists" ||
            created.error?.code === "email_exists_in_auth"
              ? "This username is already taken."
              : "Account creation could not be confirmed. Retry this form; no existing account will be removed.",
        };
    }
  }

  if (!authId)
    return {
      ok: false,
      error: "Unable to confirm the account identity. Retry.",
    };

  const finalized = await admin.rpc("create_managed_profile", {
    p_actor: actor.id,
    p_auth: authId,
    p_values: values,
    p_operation: input.operationId,
  });

  if (finalized.error) {
    // Reconcile before compensation: a committed profile must never be removed.
    const check = await admin
      .from("user")
      .select("id")
      .eq("auth_id", authId)
      .maybeSingle();

    if (check.error)
      return {
        ok: false,
        partial: true,
        error:
          "Could not confirm profile creation. Retry this form to reconcile the account.",
      };

    if (!check.data) {
      const removed = await admin.auth.admin.deleteUser(authId);
      return {
        ok: false,
        partial: !!removed.error,
        error: removed.error
          ? "Profile creation failed and account cleanup requires administrative recovery. Retry this form."
          : safeError(finalized.error),
      };
    }

    if (check.data.id !== values.id)
      return {
        ok: false,
        error: "This operation belongs to a different user. Reopen the form.",
      };
  }

  revalidatePath("/users");

  const saved = await getUser(values.id);

  return saved.ok
    ? { ok: true, user: saved.user, selfChanged: false }
    : {
        ok: false,
        partial: true,
        error:
          "Account created, but its saved profile could not be loaded. Retry to reconcile.",
      };
}
