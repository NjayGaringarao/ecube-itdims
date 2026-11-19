import "server-only";
import { uuidPattern } from "@/constants/regex";
import { createClient } from "@/lib/supabase/server";
import { getFileActor } from "./actor";
import type { UploadPolicy } from "./policy";
import type { FileActor } from "../types";

type StreamFileResult =
  | {
      ok: true;
      data: { body: ReadableStream<Uint8Array>; mimeType: string };
    }
  | { ok: false };

/** Read a policy-approved private object through the actor's RLS session. */
export const streamFile = async (
  id: string,
  expectedActor: FileActor,
  policy: UploadPolicy,
): Promise<StreamFileResult> => {
  const actor = await getFileActor(expectedActor);
  if (!actor || !uuidPattern.test(id)) return { ok: false };

  const client = await createClient();
  const file = await client
    .from("file")
    .select("id,path,bucket,mime_type,size_bytes")
    .eq("id", id)
    .eq("uploaded_by", actor.id)
    .maybeSingle();
  if (
    file.error ||
    !file.data ||
    file.data.bucket !== policy.bucket ||
    !policy.mimeTypes.includes(file.data.mime_type) ||
    file.data.size_bytes < 1 ||
    file.data.size_bytes > policy.maxBytes
  )
    return { ok: false };

  const object = await client.storage
    .from(file.data.bucket)
    .download(file.data.path)
    .asStream();
  if (object.error || !object.data) return { ok: false };

  return {
    ok: true,
    data: {
      body: object.data as ReadableStream<Uint8Array>,
      mimeType: file.data.mime_type,
    },
  };
};
