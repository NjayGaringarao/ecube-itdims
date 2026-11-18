import "server-only";
import type { VerifiedFile } from "../types";

// Supplied only by a trusted server adapter for an approved attachment purpose.
// A validator belongs to the purpose; the general FILE model is not image-only.
export type UploadPolicy = {
  bucket: string;
  mimeTypes: readonly string[];
  extensions: Readonly<Record<string, string>>;
  maxBytes: number;
  urlSeconds: number;
  verify: (
    bytes: Buffer,
    mime: string,
    maxBytes: number,
  ) => Promise<VerifiedFile>;
};
