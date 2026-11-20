import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getFileActor } from "./actor";
import { getFileMetadata } from "./get-file";
import type { UploadPolicy } from "./policy";
import type { FileActor } from "../types";

type StreamFileResult =
  | {
      ok: true;
      data: { body: ReadableStream<Uint8Array>; mimeType: string; sizeBytes: number };
    }
  | { ok: false };

/** Read a policy-approved private object through the actor's RLS session. */
export const streamFile = async (
  id: string,
  expectedActor: FileActor,
  policy: UploadPolicy,
  ownerAuthId = expectedActor.auth_id,
): Promise<StreamFileResult> => {
  const actor = await getFileActor(expectedActor);
  if (!actor) return { ok: false };

  const client = await createClient();
  const file = await getFileMetadata(client, id, ownerAuthId, policy);
  if (!file) return { ok: false };

  const object = await client.storage.from(file.bucket).download(file.path).asStream();
  if (object.error || !object.data) return { ok: false };

  return {
    ok: true,
    data: {
      body: object.data as ReadableStream<Uint8Array>,
      mimeType: file.mime_type,
      sizeBytes: file.size_bytes,
    },
  };
};
