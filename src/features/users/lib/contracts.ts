import type { User, UserProfileRecord } from "./types";
export type UserInput = User & { password: string; operationId: string };
export type UserResult =
  | { ok: true; user: UserProfileRecord; selfChanged: boolean }
  | {
      ok: false;
      error: string;
      fields?: Partial<Record<keyof User | "password", string>>;
      partial?: boolean;
      user?: UserProfileRecord;
    };
export type UsersQuery = {
  query: string;
  role: string;
  status: string;
  after?: string;
};
export type UsersPage =
  | { ok: true; users: UserProfileRecord[]; next: string | null }
  | { ok: false; error: string };

export type UserPictureInput = {
  targetId: string;
  uploadId: string;
  originalPictureId: string | null;
  expectedAuthId: string;
  operationId: string;
};

export type UserPictureResult =
  | { ok: true; pictureFileId: string }
  | { ok: false; error: string; reloadRequired?: boolean };
