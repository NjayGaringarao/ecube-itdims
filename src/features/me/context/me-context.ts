"use client";
import { createContext } from "react";
import type { PictureSaveProgress } from "@/features/shared/lib/profile-picture";
import type {
  MeDraft,
  MeProfile,
  CredentialRecovery,
} from "../lib/types";
export type MeNotification = {
  id: number;
  message: string;
  variant: "success" | "error";
};
export type MeContextValue = {
  profile: MeProfile;
  draft: MeDraft;
  dirty: boolean;
  pending: boolean;
  loading: boolean;
  ready: boolean;
  profileNeedsReload: boolean;
  pictureSource: File | string | null;
  pictureName: string;
  pictureExists: boolean;
  pictureSaveProgress: PictureSaveProgress | null;
  passwordDirty: boolean;
  passwordValid: boolean;
  profileRecovery: CredentialRecovery | null;
  passwordRecovery: CredentialRecovery | null;
  notification: MeNotification | null;
  dismissNotification: (id: number) => void;
  resetPassword: () => void;
  savePassword: () => Promise<void>;
  updateDraft: (value: Partial<MeDraft>) => void;
  choosePicture: (file: File) => void;
  removePicture: () => void;
  reset: () => void;
  save: () => Promise<void>;
  recoverAudit: (kind: "profile" | "password") => Promise<void>;
};
export const MeContext = createContext<MeContextValue | null>(null);
