"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, UserRound, UserPlus, Users } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import ListItemSmall from "@/components/ui/list-item-small";
import { FilterChipGroup } from "@/components/ui/filter-chip-group";
import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

// Preview fixtures; replace with seeded database roles when connecting the backend.
type User = { id: string; name: string; username: string; roleId: string };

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
const roleName = (id: string) =>
  roles.find((role) => role.id === id)?.type ?? "Unknown role";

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
          <div className="flex h-full min-h-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Users</h2>
              <Button
                size="sm"
                onClick={() => {
                  setMode("create");
        
                }}
              >
                <UserPlus />
                Create user
              </Button>
            </div>
            <Input
              aria-label="Search users"
              placeholder="Search users by name or username"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <FilterChipGroup
              value={role}
              onChange={setRole}
              options={[
                { value: "all", label: "All", count: users.length },
                ...roles.map((item) => ({
                  value: item.id,
                  label: item.type,
                  count: users.filter((user) => user.roleId === item.id).length,
                })),
              ]}
            />
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-4">
              {filtered.map((user) => (
                <ListItemSmall
                  key={user.id}
                  title={user.name}
                  subtitle={[user.username]}
                  icon={<UserRound className="size-6 text-background" />}
                  annotations={
                    <span className="text-[10px] text-muted-foreground">
                      {roleName(user.roleId)}
                    </span>
                  }
                  isSelected={
                    mode !== null && mode !== "create" && selectedId === user.id
                  }
                  onClick={() => {
                    setSelectedId(user.id);
                    setMode("view");
                
                  }}
                />
              ))}
              {!filtered.length && (
                <div className="py-12 text-center">
                  <p className="font-medium">No users found</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try another search or role.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setQuery("");
                      setRole("all");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Showing {filtered.length} of {users.length} users
            </p>
          </div>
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
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                  <FieldView label="User ID" value={selected.id} />
                  <FieldView label="Full name" value={selected.name} />
                  <FieldView label="Role" value={roleName(selected.roleId)} />
                  <FieldView label="Username" value={selected.username} />
                </div>
                <div className="flex flex-row gap-2 self-end">
                  <Button variant="outline" onClick={() => setMode("edit")}>Edit user</Button>
                <Button variant="destructive">Delete user</Button>
                </div>

              
              </div>
            ) : mode === "create" || (mode === "edit" && selected) ? (
              <UserForm
                key={mode === "create" ? "create" : selected!.id}
                user={mode === "create" ? null : selected}
                users={users}
                onSave={save}
                onCancel={() => (mode === "edit" ? setMode("view") : close())}
              />
            ) : null,
        }}
      />
    </div>
  );
}

function UserForm({
  user,
  users,
  onSave,
  onCancel,
}: {
  user: User | null;
  users: User[];
  onSave: (values: User) => void;
  onCancel: () => void;
}) {
  const [id, setId] = useState(() => user?.id ?? crypto.randomUUID());
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [roleId, setRoleId] = useState(user?.roleId ?? roles[1].id);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const dirty =
    !user ||
    name.trim() !== user.name ||
    username.trim().toLowerCase() !== user.username ||
    roleId !== user.roleId ||
    password.length > 0;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id.trim()) return setError("Enter a user ID.");
    if (!user && users.some((item) => item.id.toLowerCase() === id.trim().toLowerCase()))
      return setError("This user ID is already taken.");
    const normalized = username.trim().toLowerCase();
    if (!name.trim()) return setError("Enter a full name.");
    if (!/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(normalized))
      return setError(
        "Use letters and numbers separated by single dots or underscores.",
      );
    if (
      users.some(
        (item) =>
          item.id !== user?.id && item.username.toLowerCase() === normalized,
      )
    )
      return setError("This username is already taken.");
    if ((!user || password) && (password.length < 8 || !password.trim()))
      return setError("Use a password with at least 8 characters.");
    if (!roles.some((item) => item.id === roleId))
      return setError("Select a valid role.");
    // Password is validated and discarded for this UI preview; never stored in profile state.
    onSave({ id: id.trim(), name: name.trim(), username: normalized, roleId });
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="user-id">User ID</Label><Input id="user-id" value={id} onChange={(event) => setId(event.target.value)} disabled={!!user} required maxLength={120} /></div>
      <div className="space-y-2">
        <Label htmlFor="user-name">Full name</Label>
        <Input
          id="user-name"
          required
          maxLength={120}
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Full name"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="user-username">Username</Label>
        <Input
          id="user-username"
          required
          maxLength={64}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="e.g. andrea.reyes"
          aria-describedby="username-hint"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="user-role">Role</Label>
        <Select
          id="user-role"
          value={roleId}
          onChange={(event) => setRoleId(event.target.value)}
        >
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.type}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="user-password">
          {user ? "Update password" : "Password"}
        </Label>
        <div className="relative flex gap-2">
          <Input
            id="new-password"
            type={visible ? "text" : "password"}
            className="pr-10"
            autoComplete="new-password"
            placeholder="New Password"
            required={!user}
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="password-hint"
          />
          <Input
            id="repeat-password"
            type={visible ? "text" : "password"}
            className="pr-10"
            autoComplete="repeat-password"
            placeholder="Repeat Password"
            required={!user}
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="password-hint"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-0.5 right-1"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        </div>
        <p id="password-hint" className="text-xs text-muted-foreground">
          {user
            ? "For security reasons, current password cannot be shown."
            : "At least 8 characters."}
        </p>
      </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!dirty}>
          {user ? "Save changes" : "Create user"}
        </Button>
      </div>
    </form>
  );
}

