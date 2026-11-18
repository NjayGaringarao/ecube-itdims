import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getFileActor } from "./actor";
import type { UploadPolicy } from "./policy";
import type { FileActor, FileDescriptor, FileResult } from "../types";

export const getFile = async (
  id: string,
  expectedActor: FileActor,
  policy: UploadPolicy,
): Promise<FileResult<FileDescriptor>> => {
  const actor = await getFileActor(expectedActor);
  if (!actor)
    return {
      ok: false,
      error: "Sign in with the original active account to continue.",
    };
  const client = await createClient();
  const file = await client
    .from("file")
    .select("id,path,bucket,original_name,mime_type,size_bytes")
    .eq("id", id)
    .eq("uploaded_by", actor.id)
    .single();
  if (
    file.error ||
    file.data.bucket !== policy.bucket ||
    !policy.mimeTypes.includes(file.data.mime_type) ||
    file.data.size_bytes > policy.maxBytes
  )
    return { ok: false, error: "The file could not be read." };
  const signed = await client.storage
    .from(file.data.bucket)
    .createSignedUrl(file.data.path, policy.urlSeconds);
  return {
    ok: true,
    data: {
      id: file.data.id,
      url: signed.data?.signedUrl ?? null,
      expiresAt: Date.now() + policy.urlSeconds * 1000,
      originalName: file.data.original_name,
    },
    warning: signed.error ? "The file could not be read." : undefined,
  };
};
