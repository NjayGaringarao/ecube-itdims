"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { User } from "../lib/types";
import type { UserInput, UserResult } from "../lib/contracts";
import { validateUser } from "../lib/validation";
import { manager, safeError } from "../lib/server/action-helpers";

export async function updateUser(
  input: UserInput,
  original: User,
): Promise<UserResult> {
  const actor = await manager();

  if (!actor) return { ok: false, error: "Management access required." };

  const invalid = validateUser(input, false);

  if (invalid)
    return {
      ok: false,
      error: invalid.message,
      fields: invalid.field ? { [invalid.field]: invalid.message } : undefined,
    };

  if (!original || input.id !== original.id)
    return { ok: false, error: "User IDs cannot be changed." };

  const admin = createAdminClient();

  const target = await admin
    .from("user")
    .select("auth_id")
    .eq("id", input.id)
    .single();

  if (target.error) return { ok: false, error: "User not found." };

  const auth = await admin.auth.admin.getUserById(target.data.auth_id);

  if (auth.error || !auth.data.user?.email)
    return { ok: false, error: "Unable to verify the account identity." };

  if (auth.data.user.email.split("@")[0] !== original.username)
    return {
      ok: false,
      error: "The username changed. Reload the profile before saving.",
    };

  const values = {
    id: input.id,
    name: input.name.trim(),
    username: input.username.trim().toLowerCase(),
    role: input.role,
    status: input.status,
  };

  const updated = await admin.rpc("update_profile", {
    p_actor: actor.id,
    p_id: input.id,
    p_original: original,
    p_values: values,
    p_operation: input.operationId,
  });

  if (updated.error) return { ok: false, error: safeError(updated.error) };

  const credentialsChanged =
    values.username !== original.username || input.password.length > 0;
  const credentialKind =
    values.username !== original.username && input.password
      ? "username_and_password"
      : values.username !== original.username
        ? "username"
        : "password";

  let partialError = "";
  if (credentialsChanged) {
    const changed = await admin.auth.admin.updateUserById(target.data.auth_id, {
      ...(values.username !== original.username
        ? { email: `${values.username}@gmail.com`, email_confirm: true }
        : {}),
      ...(input.password ? { password: input.password } : {}),
      app_metadata: {
        users_credentials_operation: input.operationId,
        users_credentials_actor: actor.id,
        users_credentials_kind: credentialKind,
      },
    });

    if (changed.error) {
      partialError =
        "Profile changes were saved, but the credential update failed or could not be confirmed. Reload and retry the remaining changes; a password may already have changed.";
    } else {
      const logged = await admin.rpc("log_credentials", {
        p_actor: actor.id,
        p_id: input.id,
        p_operation: input.operationId,
        p_kind: credentialKind,
      });
      if (logged.error)
        partialError =
          "Credentials were updated, but their audit event could not be confirmed. Reload and retry to finish the operation.";
    }
  }

  if (
    !credentialsChanged &&
    auth.data.user.app_metadata.users_credentials_operation ===
      input.operationId &&
    auth.data.user.app_metadata.users_credentials_actor === actor.id
  ) {
    const recoveredKind =
      auth.data.user.app_metadata.users_credentials_kind;
    if (
      !["username", "password", "username_and_password"].includes(
        recoveredKind,
      )
    )
      return {
        ok: false,
        partial: true,
        error:
          "Credentials were updated, but their audit details cannot be recovered. Review the account before retrying.",
      };
    const logged = await admin.rpc("log_credentials", {
      p_actor: actor.id,
      p_id: input.id,
      p_operation: input.operationId,
      p_kind: recoveredKind,
    });

    if (logged.error)
      partialError =
        "Changes are saved, but the credential audit event still needs recovery. Retry.";
  }

  revalidatePath("/users");
  revalidatePath("/", "layout");

  // Use the trusted projection after a possible self-demotion; the next page request enforces the new access.
  const current = await admin
    .from("user")
    .select("id,name,role,status,picture_file_id")
    .eq("id", input.id)
    .single();

  const currentAuth = await admin.auth.admin.getUserById(target.data.auth_id);

  const saved =
    current.data && currentAuth.data.user?.email
      ? { ...current.data, username: currentAuth.data.user.email.split("@")[0] }
      : undefined;

  if (partialError || !saved)
    return {
      ok: false,
      partial: true,
      error:
        partialError ||
        "Changes saved, but reloading failed. Reload before retrying.",
      user: saved,
    };

  return { ok: true, user: saved, selfChanged: actor.id === saved.id };
}
