import type { Tables } from "@/types/database";

export type FileMetadata = Tables<"file">;

export type FileActor = { id: string; auth_id: string };

export type FileDescriptor = {
  id: string;
  url: string;
  originalName: string;
};

export type FileInfo = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
};

export type UploadInput = {
  name: string;
  type: string;
  size: number;
  expectedAuthId: string;
};

export type UploadAuthorization = {
  id: string;
  uploadUrl: string;
};

export type UploadReservation = { id: string };

export type UploadProgress = {
  loaded: number;
  total: number | null;
};

export type VerifiedFile = { mime_type: string; size_bytes: number };

export type FileResult<T> =
  | { ok: true; data: T; warning?: string }
  | { ok: false; error: string; reloadRequired?: boolean };
