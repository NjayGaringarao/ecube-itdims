import type { RoleEnum } from "@/features/users/lib/types";

export type MeProfile = {
  id: string;
  name: string;
  role: RoleEnum;
  picture_file_id: string | null;
};

// Credentials belong to Auth, separate from the public profile.
export type MeAuth = { email: string };
export type MeDraft = {
  name: string;
  username: string;
  password: string;
  repeatPassword: string;
  picture: File | null;
};
