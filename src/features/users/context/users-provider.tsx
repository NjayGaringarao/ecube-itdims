"use client";

import { useState, type ReactNode } from "react";
import type { User } from "@/features/users/lib/types";
import { UsersContext, type UserDraft } from "./users-context";
// Preview fixtures stay local until backend integration.
const roles = [
  { id: "xx1", type: "Executive" },
  { id: "xx2", type: "IT" },
  { id: "xx3", type: "Agents" },
];

const initialUsers: User[] = [
  {
    id: "2024-11-0001",
    name: "Enrique Corpus",
    username: "ecorpus",
    roleId: "xx1",
  },
  {
    id: "2026-07-0001",
    name: "Mathew Espejo",
    username: "mespejo",
    roleId: "xx2",
  },
  {
    id: "2026-07-0002",
    name: "Isabella Cruz",
    username: "icruz",
    roleId: "xx3",
  },
  {
    id: "2026-07-0003",
    name: "Gabriel Mendoza",
    username: "gmendoza",
    roleId: "xx3",
  },
];

const emptyDraft = (): UserDraft => ({ id: "", name: "", username: "", roleId: roles[1].id, password: "", visible: false, error: "" });

const emailFor = (username: string) => `${username}@gmail.com`;

export function UsersProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState(initialUsers);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const resetDraft = () => setDraft(emptyDraft());
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const selected = users.find((user) => user.id === selectedId) ?? null;
  const filtered = users.filter(
    (user) =>
      (role === "all" || user.roleId === role) &&
      `${user.name} ${emailFor(user.username)}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const close = () => { resetDraft(); setMode(null); };

  function save(values: User) {
    if (mode !== "create" && (mode !== "edit" || !selected)) return;
    const creating = mode === "create";
    const saved = {
      ...values,
      id: creating ? values.id : selected!.id,
    };
    setUsers((current) =>
      creating
        ? [saved, ...current]
        : current.map((user) => (user.id === saved.id ? saved : user)),
    );
    resetDraft();
    setSelectedId(saved.id);
    setMode("view");
    if (creating) {
      setQuery("");
      setRole("all");
    }
  }

  return <UsersContext.Provider value={{
    users, roles, filtered, query, role, selected, mode, draft,
    updateDraft: (values) => setDraft((current) => ({ ...current, ...values })),
    selectedId: mode !== null && mode !== "create" ? selectedId : null,
    setQuery, setRole, save, close,
    selectUser: (user) => { resetDraft(); setSelectedId(user.id); setMode("view"); },
    openCreate: () => { setDraft({ ...emptyDraft(), id: crypto.randomUUID() }); setMode("create"); },
    openEdit: () => { if (selected) { setDraft({ ...emptyDraft(), ...selected }); setMode("edit"); } },
    cancelForm: () => { resetDraft(); setMode(mode === "edit" ? "view" : null); },
    clearFilters: () => { setQuery(""); setRole("all"); },
  }}>{children}</UsersContext.Provider>;
}

