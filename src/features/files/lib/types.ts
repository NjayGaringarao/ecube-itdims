import type { Tables } from "@/types/database";

export type FileMetadata = Tables<"file">;
export type FileActor = { id: string; auth_id: string };
export type FileDescriptor = {
  id: string;
  url: string | null;
  expiresAt: number;
  originalName: string;
};
export type UploadInput = {
  name: string;
  type: string;
  size: number;
  expectedAuthId: string;
};
export type UploadAuthorization = {
  id: string;
  bucket: string;
  path: string;
  token: string;
};
export type VerifiedFile = { mime_type: string; size_bytes: number };
export type FileResult<T> =
  | { ok: true; data: T; warning?: string }
  | { ok: false; error: string; reloadRequired?: boolean };
