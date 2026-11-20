import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManage } from "@/features/app-shell/lib/access";
import { getFileActor } from "../lib/server/actor";
import { fileError } from "../lib/server/error";
import type { UploadPolicy } from "../lib/server/policy";
import type {
  FileResult,
  UploadInput,
  UploadReservation,
} from "../lib/types";

// The browser-facing feature action binds its purpose's policy on the server.
// Keeping this API server-only prevents clients from choosing storage policy.
export const prepareUpload = async (
  input: UploadInput,
  policy: UploadPolicy,
  targetId?: string,
): Promise<FileResult<UploadReservation>> => {
  const actor = await getFileActor();
  if (!actor)
    return { ok: false, error: "Sign in with an active account to continue." };
  if (targetId !== undefined && !canManage(actor.role))
    return { ok: false, error: "Management access required.", reloadRequired: true };
  if (input?.expectedAuthId !== actor.auth_id)
    return {
      ok: false,
      reloadRequired: true,
      error:
        "The signed-in account changed. Reload this page before continuing.",
    };
  if (
    !input ||
    Object.keys(input).some(
      (key) => !["name", "type", "size", "expectedAuthId"].includes(key),
    ) ||
    typeof input.name !== "string" ||
    !input.name.trim() ||
    input.name.length > 255 ||
    !policy.mimeTypes.includes(input.type) ||
    !Number.isInteger(input.size) ||
    input.size < 1 ||
    input.size > policy.maxBytes
  )
    return {
      ok: false,
      error: "The file does not meet this upload's requirements.",
    };

  const admin = createAdminClient();
  const reserved = await admin.rpc("prepare_file_upload", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_name: input.name,
    p_mime: input.type,
    p_size: input.size,
    p_bucket: policy.bucket,
    p_extension: policy.extensions[input.type],
    p_target: targetId,
  });
  if (reserved.error) return { ok: false, error: fileError(reserved.error) };
  const task = reserved.data as { id: string };
  return { ok: true, data: { id: task.id } };
};
