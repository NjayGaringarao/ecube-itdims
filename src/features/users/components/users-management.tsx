"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";

import type { User } from "@/features/users/lib/types";
import { UsersList } from "@/features/users/components/users-list";
import { UserProfile } from "@/features/users/components/user-profile";
import { UserForm } from "@/features/users/components/user-form";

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

const emailFor = (username: string) => `${username}@gmail.com`;

export default function UsersManagement() {
  const [users, setUsers] = useState(initialUsers);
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
  const close = () => setMode(null);

  function save(values: User) {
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
    setSelectedId(saved.id);
    setMode("view");
    if (creating) {
      setQuery("");
      setRole("all");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={
          <UsersList
            users={users}
            filtered={filtered}
            roles={roles}
            query={query}
            role={role}
            selectedId={mode !== null && mode !== "create" ? selectedId : null}
            onQueryChange={setQuery}
            onRoleChange={setRole}
            onSelect={(user) => { setSelectedId(user.id); setMode("view"); }}
            onCreate={() => setMode("create")}
            onClearFilters={() => { setQuery(""); setRole("all"); }}
          />
        }
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Users className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a user</p>
            <p className="mt-1 text-sm">
              View their profile and manage their account.
            </p>
          </div>
        }
        panel={{
          open: mode !== null,
          title:
            mode === "create"
              ? "Create user"
              : mode === "edit"
                ? "Edit user"
                : (selected?.name ?? "User details"),
          description:
            mode === "create"
              ? "Set up a profile and sign-in credentials."
              : undefined,
          onOpenChange: (open) => {
            if (!open) close();
          },
          content:

            mode === "view" && selected ? (
              <UserProfile user={selected} roles={roles} onEdit={() => setMode("edit")} />
            ) : mode === "create" || (mode === "edit" && selected) ? (
              <UserForm
                key={mode === "create" ? "create" : selected!.id}
                user={mode === "create" ? null : selected}
                users={users}
                roles={roles}
                onSave={save}
                onCancel={() => (mode === "edit" ? setMode("view") : close())}
              />
            ) : null,
        }}
      />
    </div>
  );
}
