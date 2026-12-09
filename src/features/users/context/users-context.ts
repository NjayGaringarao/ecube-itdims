"use client";

import { createContext } from "react";
import type { User, Role, UserProfileRecord } from "@/features/users/lib/types";
import type { PictureSaveProgress } from "@/features/shared/lib/profile-picture";
import type { UserInput } from "../lib/contracts";

export type UserDraft = UserInput & {
  repeatPassword: string;
  isVisible: boolean;
  error: string;
  fieldErrors: Partial<Record<keyof User | "password", string>>;
};

export type UserPictureDraft = {
  file: File | null;
  originalPictureId: string | null;
  error: string;
  isReloadRequired?: boolean;
  uploadedId?: string;
};

export type UsersContextValue = {
  draft: UserDraft;
  pictureDraft: UserPictureDraft | null;
  pictureProgress: PictureSaveProgress | null;
  choosePicture: (file: File) => void;
  cancelPicture: () => void;
  savePicture: () => Promise<void>;
  reloadPicture: () => Promise<void>;
  isPending: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  isDetailLoading: boolean;
  listError: string;
  actionError: string;
  nextCursor: string | null;
  loadMore: () => Promise<void>;
  retry: () => void;
  updateDraft: (values: Partial<UserDraft>) => void;
  users: UserProfileRecord[];
  roles: Role[];
  filtered: UserProfileRecord[];
  query: string;
  role: string;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  selected: UserProfileRecord | null;
  selectedId: string | null;
  selectedIdFromUrl: string | null;
  mode: "view" | "edit" | "create" | null;
  setQuery: (value: string) => void;
  setRole: (value: string) => void;
  selectUser: (user: UserProfileRecord) => void;
  selectUserById: (id: string) => void;
  openCreate: () => void;
  openEdit: () => void;
  close: () => void;
  cancelForm: () => void;
  clearFilters: () => void;
  save: (user: UserInput) => Promise<void>;
  toggleStatus: () => Promise<void>;
};

export const UsersContext = createContext<UsersContextValue | null>(null);
