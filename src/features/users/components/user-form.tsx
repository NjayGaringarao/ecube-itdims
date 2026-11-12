"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { User, Role } from "@/features/users/lib/types";
export function UserForm({
  roles,
  user,
  users,
  onSave,
  onCancel,
}: {
  roles: Role[];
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


