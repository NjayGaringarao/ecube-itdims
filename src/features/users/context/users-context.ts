"use client";

import { createContext } from "react";
import type { User, Role } from "@/features/users/lib/types";
import type { UserInput } from "../lib/contracts";

export type UserDraft = UserInput & {
  repeatPassword: string;
  visible: boolean;
  error: string;
  fieldErrors: Partial<Record<keyof User | "password", string>>;
};

export type UsersContextValue = {
  draft: UserDraft;
  pending: boolean;
  loading: boolean;
  listError: string;
  actionError: string;
  nextCursor: string | null;
  loadMore: () => Promise<void>;
  retry: () => void;
  updateDraft: (values: Partial<UserDraft>) => void;
  users: User[];
  roles: Role[];
  filtered: User[];
  query: string;
  role: string;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  selected: User | null;
  selectedId: string | null;
  mode: "view" | "edit" | "create" | null;
  setQuery: (value: string) => void;
  setRole: (value: string) => void;
  selectUser: (user: User) => void;
  openCreate: () => void;
  openEdit: () => void;
  close: () => void;
  cancelForm: () => void;
  clearFilters: () => void;
  save: (user: UserInput) => Promise<void>;
  toggleStatus: () => Promise<void>;
};

export const UsersContext = createContext<UsersContextValue | null>(null);
