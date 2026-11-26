"use server";

import { uuidPattern } from "@/constants/regex";
import { verifyUpload } from "@/features/files/lib/server/verify-upload";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserPictureInput, UserPictureResult } from "../lib/contracts";
import { manager, safeError } from "../lib/server/action-helpers";

const isUuid = (id: unknown): id is string =>
  typeof id === "string" && uuidPattern.test(id);

export const replaceUserPicture = async (
  input: UserPictureInput,
): Promise<UserPictureResult> => {
  const actor = await manager();
  if (!actor || actor.auth_id !== input?.expectedAuthId)
    return {
      ok: false,
      error: "Sign in with the original active management account to continue.",
      reloadRequired: true,
    };
  if (
    typeof input.targetId !== "string" ||
    !input.targetId.trim() ||
    input.targetId.length > 120 ||
    !isUuid(input.uploadId) ||
    !isUuid(input.operationId) ||
    (input.originalPictureId !== null && !isUuid(input.originalPictureId))
  )
    return { ok: false, error: "Invalid profile picture details." };

  const verified = await verifyUpload(
    input.uploadId,
    actor,
    profilePicturePolicy,
    input.targetId,
  );
  if (!verified.ok) return verified;

  const { data, error } = await createAdminClient().rpc("replace_user_picture", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_target: input.targetId,
    p_upload: input.uploadId,
    p_verified: verified.data,
    p_operation: input.operationId,
    ...(input.originalPictureId !== null
      ? { p_original: input.originalPictureId }
      : {}),
  });
  if (!error && isUuid(data)) return { ok: true, pictureFileId: data };
  return {
    ok: false,
    error: error
      ? safeError(error)
      : "The picture save could not be confirmed. Reload the picture before retrying.",
    reloadRequired: true,
  };
};
