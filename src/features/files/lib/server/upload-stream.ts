import "server-only";
import { uuidPattern } from "@/constants/regex";
import { canManage } from "@/features/app-shell/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { getFileActor } from "./actor";
import type { UploadPolicy } from "./policy";

type UploadStreamResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

const failure = (error: string, status: number): UploadStreamResult => ({
  ok: false,
  error,
  status,
});

const tokenExpiry = (token: string) => {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString(),
    ) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
};

/** Stream an authorized reservation to its immutable Storage object. */
export const uploadReservedFile = async (
  request: Request,
  id: string,
  policy: UploadPolicy,
  managed = false,
): Promise<UploadStreamResult> => {
  const actor = await getFileActor();
  if (!actor)
    return failure("Sign in with an active account to continue.", 401);
  if (managed && !canManage(actor.role))
    return failure("Management access required.", 403);
  if (!uuidPattern.test(id) || !request.body)
    return failure("Invalid or missing upload content.", 400);

  const admin = createAdminClient();
  const reserved = await admin.rpc("get_file_upload", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_id: id,
    p_managed: managed || undefined,
  });
  if (reserved.error)
    return failure("The upload is expired or unavailable.", 404);

  const task = reserved.data as {
    bucket: string;
    path: string;
    mime_type: string;
    size_bytes: number;
  };
  if (
    typeof task.bucket !== "string" ||
    typeof task.path !== "string" ||
    !task.path ||
    typeof task.mime_type !== "string" ||
    task.bucket !== policy.bucket ||
    !policy.mimeTypes.includes(task.mime_type) ||
    !Number.isInteger(task.size_bytes) ||
    task.size_bytes < 1 ||
    task.size_bytes > policy.maxBytes
  )
    return failure("The upload does not match its reservation.", 400);

  const contentType = request.headers.get("content-type");
  const contentEncoding = request.headers.get("content-encoding");
  if (
    contentType !== task.mime_type ||
    (contentEncoding !== null && contentEncoding !== "identity")
  )
    return failure("The upload does not match its reservation.", 415);

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0)
      return failure("Invalid upload length.", 400);
    if (length > policy.maxBytes) return failure("The upload is too large.", 413);
    if (length !== task.size_bytes)
      return failure("The upload does not match its reservation.", 400);
  }

  const signed = await admin.storage
    .from(task.bucket)
    .createSignedUploadUrl(task.path, { upsert: false });
  if (signed.error)
    return failure("Unable to authorize the file upload.", 502);

  const expires = tokenExpiry(signed.data.token);
  if (expires === null || expires * 1000 <= Date.now())
    return failure("Unable to authorize the file upload.", 502);

  const bound = await admin.rpc("set_file_upload_expiry", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_id: id,
    p_expires: new Date(expires * 1000).toISOString(),
    p_managed: managed || undefined,
  });
  if (bound.error) return failure("Unable to prepare the file upload.", 409);

  let received = 0;
  const counted = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        received += chunk.byteLength;
        if (received > task.size_bytes || received > policy.maxBytes) {
          controller.error(new Error("Upload exceeded its reserved size."));
          return;
        }
        controller.enqueue(chunk);
      },
      flush(controller) {
        if (received !== task.size_bytes)
          controller.error(new Error("Upload did not match its reserved size."));
      },
    }),
  );

  try {
    const uploaded = await admin.storage
      .from(task.bucket)
      .uploadToSignedUrl(task.path, signed.data.token, counted, {
        cacheControl: "0",
        contentType: task.mime_type,
        duplex: "half",
        upsert: false,
      });
    if (uploaded.error || received !== task.size_bytes)
      return failure("The file upload could not be completed.", 502);
  } catch {
    return failure("The file upload could not be completed.", 400);
  }

  return { ok: true };
};
