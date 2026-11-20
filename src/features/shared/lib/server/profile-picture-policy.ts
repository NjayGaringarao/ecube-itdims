import "server-only";
import { verifyImage } from "@/features/files/lib/server/verify-image";
import type { UploadPolicy } from "@/features/files/lib/server/policy";
import {
  pictureBucket,
  pictureMaxBytes,
  pictureMimeTypes,
} from "../profile-picture";

// This server-bound purpose is never accepted as browser input.
export const profilePicturePolicy: UploadPolicy = {
  bucket: pictureBucket,
  mimeTypes: pictureMimeTypes,
  maxBytes: pictureMaxBytes,
  extensions: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  verify: verifyImage,
};
