import "server-only";
import { uuidPattern } from "@/constants/regex";
import { canManage } from "@/features/app-shell/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { getFileActor } from "./actor";
import { fileError } from "./error";
import type { UploadPolicy } from "./policy";
import type { FileActor, FileResult, VerifiedFile } from "../types";

export const verifyUpload = async (
  id: string,
  expectedActor: FileActor,
  policy: UploadPolicy,
  targetId?: string,
): Promise<FileResult<VerifiedFile>> => {
  const actor = await getFileActor(expectedActor);
  
  if (!actor)
    return {
      ok: false,
      error: "Sign in with the original active account to continue.",
    };
  if (targetId !== undefined && !canManage(actor.role))
    return { ok: false, error: "Management access required.", reloadRequired: true };
  
  if (!uuidPattern.test(id))
    return { ok: false, error: "Select and upload the file again." };
  
  const admin = createAdminClient();
  
  const reserved = await admin.rpc("get_file_upload", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_id: id,
    p_managed: targetId !== undefined || undefined,
  });
  
  if (reserved.error) return { ok: false, error: fileError(reserved.error) };
  
  const task = reserved.data as {
    owner_id: string;
    bucket: string;
    path: string;
    mime_type: string;
    size_bytes: number;
  };
  
  if (
    task.owner_id !== (targetId ?? actor.id) ||
    task.bucket !== policy.bucket ||
    !policy.mimeTypes.includes(task.mime_type) ||
    task.size_bytes < 1 ||
    task.size_bytes > policy.maxBytes
  )
    return {
      ok: false,
      error: "The file is not eligible for this upload purpose.",
    };
  
  const object = await admin.storage.from(task.bucket).download(task.path);
  
  if (object.error)
    return { ok: false, error: "Unable to verify the uploaded file." };
  
  try {
    const verified = await policy.verify(
      Buffer.from(await object.data.arrayBuffer()),
      task.mime_type,
      policy.maxBytes,
    );
  
    if (
      verified.size_bytes !== task.size_bytes ||
      verified.mime_type !== task.mime_type
    )
      return {
        ok: false,
        error: "The file differs from its upload reservation.",
      };
    return { ok: true, data: verified };
  
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Invalid file contents.",
    };
  }
};
