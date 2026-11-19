import type { RoleEnum } from "@/features/users/lib/types";
import type { FileDescriptor } from "@/features/files/lib/types";

export type MeProfile = {
  id: string;
  name: string;
  role: RoleEnum;
  picture_file_id: string | null;
};

export type MeSnapshot = {
  authId: string;
  profile: MeProfile;
  username: string;
  picture: FileDescriptor | null;
  pictureError?: string;
};

export type PictureIntent = "keep" | "replace" | "remove";

export type MeDraft = {
  name: string;
  username: string;
  password: string;
  repeatPassword: string;
  picture: File | null;
  pictureIntent: PictureIntent;
};

export type PictureSaveProgress = {
  phase: "preparing" | "uploading" | "confirming" | "saving";
  percent: number | null;
};

export type ProfileInput = {
  name: string;
  username: string;
  original: {
    authId: string;
    name: string;
    picture_file_id: string | null;
    username: string;
  };
  pictureIntent: PictureIntent;
  uploadId: string | null;
  operation: string;
};

export type MeResult<T> =
  | {
      ok: true;
      data: T;
      warning?: string;
    }
  | {
      ok: false;
      error: string;
      partial?: boolean;
      reloadRequired?: boolean;
      snapshot?: MeSnapshot;
      receipt?: string;
    };

export type CredentialRecovery = {
  operation: string;
  receipt: string;
};
