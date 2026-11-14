"use client";

import { createContext } from "react";
import type { MeDraft, MeProfile } from "../lib/types";

export type MeContextValue = {
  profile: MeProfile;
  draft: MeDraft;
  dirty: boolean;
  error: string;
  message: string;
  passwordDirty: boolean;
  passwordValid: boolean;
  passwordError: string;
  passwordMessage: string;
  resetPassword: () => void;
  savePassword: () => void;
  updateDraft: (value: Partial<MeDraft>) => void;
  choosePicture: (file: File) => void;
  reset: () => void;
  save: () => void;
};
export const MeContext = createContext<MeContextValue | null>(null);
