import "server-only";
import { uuidPattern } from "@/constants/regex";
import { createClient } from "@/lib/supabase/server";
import { getFileActor } from "./actor";
import type { UploadPolicy } from "./policy";
import type { FileActor, FileInfo, FileResult } from "../types";

export const getFileMetadata = async (
  client: Awaited<ReturnType<typeof createClient>>,
  id: string,
  ownerAuthId: string,
  policy: UploadPolicy,
) => {
  if (!uuidPattern.test(id)) return null;

  const { data, error } = await client
    .from("file")
    .select("id,path,bucket,original_name,mime_type,size_bytes")
    .eq("id", id)
    .maybeSingle();

  if (
    error ||
    !data ||
    data.path.split("/", 1)[0] !== ownerAuthId ||
    data.bucket !== policy.bucket ||
    !policy.mimeTypes.includes(data.mime_type) ||
    data.size_bytes < 1 ||
    data.size_bytes > policy.maxBytes
  )
    return null;
  return data;
};

export const getFile = async (
  id: string,
  expectedActor: FileActor,
  policy: UploadPolicy,
): Promise<FileResult<FileInfo>> => {
  const actor = await getFileActor(expectedActor);
  if (!actor)
    return {
      ok: false,
      error: "Sign in with the original active account to continue.",
    };

  const client = await createClient();
  const file = await getFileMetadata(client, id, actor.auth_id, policy);
  if (!file) return { ok: false, error: "The file could not be read." };

  return {
    ok: true,
    data: {
      id: file.id,
      originalName: file.original_name,
      mimeType: file.mime_type,
      sizeBytes: file.size_bytes,
    },
  };
};
