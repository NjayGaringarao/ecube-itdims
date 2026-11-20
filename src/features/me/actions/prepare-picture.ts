"use server";
import { prepareUpload } from "@/features/files/actions/prepare-upload";
import type { UploadInput } from "@/features/files/lib/types";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";

// Bind Me's trusted purpose; Files independently authorizes and prepares the upload.
export const preparePicture = async (input: UploadInput) =>
  prepareUpload(input, profilePicturePolicy).then((result) =>
    result.ok
      ? {
          ...result,
          data: {
            id: result.data.id,
            uploadUrl: `/api/files/profile-pictures/uploads/${result.data.id}`,
          },
        }
      : result,
  );
