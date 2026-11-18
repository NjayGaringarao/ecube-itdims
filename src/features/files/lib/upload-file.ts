import { createClient } from "@/lib/supabase/client";
import type { FileResult, UploadAuthorization } from "./types";

export const uploadFile = async (
  authorization: UploadAuthorization,
  file: File,
): Promise<FileResult<string>> => {
  try {
    const { error } = await createClient()
      .storage.from(authorization.bucket)
      .uploadToSignedUrl(authorization.path, authorization.token, file, {
        contentType: file.type,
      });
    return error
      ? {
          ok: false,
          error: "File upload failed. Your saved record is unchanged.",
        }
      : { ok: true, data: authorization.id };
  } catch {
    // No consumer mutation has started; preserve its draft and allow a deliberate retry.
    return {
      ok: false,
      error: "File upload failed. Your saved record is unchanged.",
    };
  }
};
