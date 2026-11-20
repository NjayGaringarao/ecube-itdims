"use server";

import { prepareUpload } from "@/features/files/actions/prepare-upload";
import type { FileResult, UploadAuthorization, UploadInput } from "@/features/files/lib/types";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";

export const prepareUserPicture = async (
  targetId: string,
  input: UploadInput,
): Promise<FileResult<UploadAuthorization>> => {
  if (typeof targetId !== "string" || !targetId.trim() || targetId.length > 120)
    return { ok: false, error: "Invalid user ID." };

  const result = await prepareUpload(input, profilePicturePolicy, targetId);
  if (!result.ok) return result;
  const { id } = result.data;
  return {
    ok: true,
    data: { id, uploadUrl: `/api/files/profile-pictures/managed-uploads/${id}` },
  };
};
