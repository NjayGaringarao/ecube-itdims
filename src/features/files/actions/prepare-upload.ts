import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getFileActor } from "../lib/server/actor";
import { fileError } from "../lib/server/error";
import type { UploadPolicy } from "../lib/server/policy";
import type {
  FileResult,
  UploadAuthorization,
  UploadInput,
} from "../lib/types";

// The browser-facing feature action binds its purpose's policy on the server.
// Keeping this API server-only prevents clients from choosing storage policy.
export const prepareUpload = async (
  input: UploadInput,
  policy: UploadPolicy,
): Promise<FileResult<UploadAuthorization>> => {
  const actor = await getFileActor();
  if (!actor)
    return { ok: false, error: "Sign in with an active account to continue." };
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
  });
  if (reserved.error) return { ok: false, error: fileError(reserved.error) };
  const task = reserved.data as { id: string; bucket: string; path: string };
  const signed = await admin.storage
    .from(task.bucket)
    .createSignedUploadUrl(task.path, { upsert: false });
  if (signed.error)
    return { ok: false, error: "Unable to authorize the file upload." };
  let expires: number;
  try {
    // This token came from Storage, not from the caller. Read its actual lifetime.
    expires = JSON.parse(
      Buffer.from(signed.data.token.split(".")[1], "base64url").toString(),
    ).exp;
  } catch {
    return {
      ok: false,
      error: "Unable to verify the upload authorization lifetime.",
    };
  }
  if (!Number.isFinite(expires) || expires * 1000 <= Date.now())
    return { ok: false, error: "The upload authorization is expired." };
  const bound = await admin.rpc("set_file_upload_expiry", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_id: task.id,
    p_expires: new Date(expires * 1000).toISOString(),
  });
  if (bound.error)
    return { ok: false, error: "Unable to prepare this file upload." };
  return { ok: true, data: { ...task, token: signed.data.token } };
};
