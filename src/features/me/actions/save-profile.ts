"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { usernamePattern, uuidPattern } from "@/constants/regex";
import {
  self,
  meError,
  refreshMe,
  finishCredentials,
} from "../lib/server/helpers";
import { cleanFiles } from "@/features/files/lib/server/cleanup";
import { verifyUpload } from "@/features/files/lib/server/verify-upload";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";
import { getMe } from "./get-me";
import type { MeResult, MeSnapshot, ProfileInput } from "../lib/types";

export const saveProfile = async (
  input: ProfileInput,
): Promise<MeResult<MeSnapshot>> => {
  const actor = await self();
  if (!actor)
    return { ok: false, error: "Sign in with an active account to continue." };

  if (input?.original?.authId !== actor.auth_id)
    return {
      ok: false,
      reloadRequired: true,
      error:
        "The signed-in account changed. Reload this page before continuing.",
    };

  if (
    !input ||
    Object.keys(input).some(
      (key) =>
        ![
          "name",
          "username",
          "original",
          "pictureIntent",
          "uploadId",
          "operation",
        ].includes(key),
    ) ||
    typeof input.name !== "string" ||
    !input.name.trim() ||
    input.name.length > 120 ||
    typeof input.username !== "string" ||
    input.username.length > 64 ||
    !usernamePattern.test(input.username.trim().toLowerCase()) ||
    !uuidPattern.test(input.operation) ||
    !input.original ||
    typeof input.original.username !== "string" ||
    !["keep", "replace", "remove"].includes(input.pictureIntent)
  )
    return {
      ok: false,
      error: "Enter valid name, username, and picture details.",
    };

  const admin = createAdminClient();

  const username = input.username.trim().toLowerCase();

  // Check before committing profile fields, then check again before the separate Auth update.
  const identity = await admin.auth.admin.getUserById(actor.auth_id);
  if (
    identity.error ||
    identity.data.user?.email?.split("@")[0] !== input.original.username
  )
    return {
      ok: false,
      reloadRequired: true,
      error: "The username changed. Reload and review before saving.",
    };

  let verified = null;

  if (input.pictureIntent === "replace") {
    if (!input.uploadId || !uuidPattern.test(input.uploadId))
      return { ok: false, error: "Select and upload the image again." };
    const result = await verifyUpload(
      input.uploadId,
      actor,
      profilePicturePolicy,
    );
    if (!result.ok) return result;
    verified = result.data;
  }

  const committed = await admin.rpc("save_me_profile", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_original: {
      name: input.original.name,
      picture_file_id: input.original.picture_file_id,
    },
    p_name: input.name.trim(),
    p_intent: input.pictureIntent,
    p_upload: input.uploadId ?? undefined,
    p_verified: verified ?? undefined,
    p_operation: input.operation,
  });

  if (committed.error)
    return {
      ok: false,
      error: meError(committed.error),
      reloadRequired: !["22023", "22P02", "23514"].includes(
        committed.error.code,
      ),
    };

  let partial = "";

  let receipt: string | undefined;

  if (username !== input.original.username) {
    const begun = await admin.rpc("begin_me_credentials", {
      p_actor: actor.id,
      p_auth: actor.auth_id,
      p_operation: input.operation,
      p_kind: "username",
      p_email: `${username}@gmail.com`,
    });

    if (begun.error) partial = meError(begun.error);
    else if (begun.data !== "new")
      partial =
        "A prior credential request cannot be repeated automatically. Reload your identity before continuing.";
    else {
      const check = await admin.auth.admin.getUserById(actor.auth_id);
      const active = await admin
        .from("user")
        .select("status")
        .eq("id", actor.id)
        .single();
      if (
        check.error ||
        check.data.user?.email?.split("@")[0] !== input.original.username ||
        active.data?.status !== "ACTIVE"
      ) {
        await admin.rpc("finish_me_credentials", {
          p_actor: actor.id,
          p_auth: actor.auth_id,
          p_operation: input.operation,
          p_state: "failed",
        });
        partial =
          "The account changed before the username could be saved. Reload and review.";
      } else {
        const changed = await admin.auth.admin.updateUserById(actor.auth_id, {
          email: `${username}@gmail.com`,
          email_confirm: true,
        });
        if (changed.error) {
          await admin.rpc("finish_me_credentials", {
            p_actor: actor.id,
            p_auth: actor.auth_id,
            p_operation: input.operation,
            p_state:
              changed.error.status &&
              changed.error.status >= 400 &&
              changed.error.status < 500
                ? "failed"
                : "uncertain",
          });
          partial =
            "Profile saved, but the username change failed or is uncertain. Reload before retrying the username.";
        } else {
          const audit = await finishCredentials(actor, input.operation);
          if (audit) {
            partial = audit.error;
            receipt = audit.receipt;
          }
          const client = await createClient();
          const refreshed = await client.auth.refreshSession();
          if (refreshed.error)
            partial ||=
              "Username saved. Sign in again if your session cannot refresh.";
        }
      }
    }
  }

  const cleaned = await cleanFiles(actor).catch(() => false);

  refreshMe();

  const current = await getMe();

  if (!current.ok)
    return {
      ok: false,
      partial: true,
      reloadRequired: true,
      error:
        partial ||
        "Profile saved, but reloading failed. Reload before another attempt.",
      receipt,
    };

  if (partial)
    return {
      ok: false,
      partial: true,
      error: partial,
      snapshot: current.data,
      receipt,
    };

  if (!cleaned)
    console.warn("Me picture cleanup retained for maintenance retry.");

  return { ok: true, data: current.data };
};
