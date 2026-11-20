export const pictureBucket = "profile-pictures";

export const pictureMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const pictureMaxBytes = 20 * 1024 * 1024;

export const profilePictureUrl = (id: string, size?: "thumbnail") =>
  `/api/files/profile-pictures/${encodeURIComponent(id)}${size ? "?size=thumbnail" : ""}`;

export type PictureSaveProgress = {
  phase: "preparing" | "uploading" | "confirming" | "saving";
  percent: number | null;
};

export const pictureUploadProgress = (
  loaded: number,
  total: number,
): PictureSaveProgress => ({
  phase: loaded >= total ? "confirming" : "uploading",
  percent: Math.min(100, Math.floor((loaded / total) * 100)),
});
