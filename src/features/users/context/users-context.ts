"use client";

import { createContext } from "react";
import type { User, Role } from "@/features/users/lib/types";

export type UserDraft = User & { password: string; visible: boolean; error: string };

export type UsersContextValue = {
  draft: UserDraft;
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
  save: (user: User) => void;
  toggleStatus: () => void;
};

export const UsersContext = createContext<UsersContextValue | null>(null);
