"use client";

import { usernamePattern, passwordPattern } from "@/constants/regex";
import { type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { userStatuses } from "@/features/users/constant/users";
import type { RoleEnum, UserStatusEnum } from "@/features/users/lib/types";
import { useUsers } from "@/features/users/context/use-users";

export function UserForm() {
  const {
    roles,
    isPending,
    selected,
    mode,
    save: onSave,
    cancelForm: onCancel,
    draft,
    updateDraft,
  } = useUsers();
  const user = mode === "create" ? null : selected;
  const {
    id,
    name,
    username,
    role: roleValue,
    status,
    password,
    repeatPassword,
    operationId,
    isVisible,
    error,
    fieldErrors,
  } = draft;
  const setError = (error: string) => updateDraft({ error });
  const isDirty =
    !user ||
    name.trim() !== user.name ||
    username.trim().toLowerCase() !== user.username ||
    roleValue !== user.role ||
    status !== user.status ||
    password.length > 0 ||
    error.length > 0;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id.trim()) return setError("Enter a user ID.");
    const normalized = username.trim().toLowerCase();
    if (!name.trim()) return setError("Enter a full name.");
    if (!usernamePattern.test(normalized))
      return setError(
        "Use letters and numbers separated by single dots or underscores.",
      );
    if ((!user || password) && !passwordPattern.test(password))
      return setError("Use a password with at least 8 characters.");
    if (password !== repeatPassword)
      return setError("Both passwords must match.");
    if (!roles.some((item) => item.id === roleValue))
      return setError("Select a valid role.");
    if (!userStatuses.includes(status))
      return setError("Select a valid user status.");
    onSave({
      id: id.trim(),
      name: name.trim(),
      username: normalized,
      role: roleValue,
      status,
      password,
      operationId,
    });
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset
        disabled={isPending}
        className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3"
      >
        <div className="space-y-2">
          <Label htmlFor="user-id">User ID</Label>
          <Input
            id="user-id"
            aria-invalid={!!fieldErrors.id}
            value={id}
            onChange={(event) => updateDraft({ id: event.target.value })}
            disabled={!!user}
            required
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="user-name">Full name</Label>
          <Input
            id="user-name"
            aria-invalid={!!fieldErrors.name}
            required
            maxLength={120}
            autoComplete="name"
            value={name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            placeholder="Juan A. Dela Cruz"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="user-username">Username</Label>
          <Input
            id="user-username"
            aria-invalid={!!fieldErrors.username}
            required
            maxLength={64}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => updateDraft({ username: event.target.value })}
            placeholder="jdelacruz"
            aria-describedby="username-hint"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="user-role">Role</Label>
          <Select
            id="user-role"
            aria-invalid={!!fieldErrors.role}
            value={roleValue}
            onChange={(event) =>
              updateDraft({ role: event.target.value as RoleEnum })
            }
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.type}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="user-status">Status</Label>
          <Select
            id="user-status"
            aria-invalid={!!fieldErrors.status}
            value={status}
            onChange={(event) =>
              updateDraft({ status: event.target.value as UserStatusEnum })
            }
          >
            {userStatuses.map((value) => (
              <option key={value} value={value}>
                {value === "ACTIVE" ? "Active" : "Inactive"}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-password">
            {user ? "Update password" : "Password"}
          </Label>
          <div className="relative flex gap-2">
            <Input
              id="new-password"
              aria-invalid={!!fieldErrors.password}
              type={isVisible ? "text" : "password"}
              className="pr-10"
              autoComplete="new-password"
              aria-label={user ? "Update password" : "Password"}
              placeholder="New Password"
              required={!user}
              minLength={8}
              value={password}
              onChange={(event) =>
                updateDraft({ password: event.target.value })
              }
              aria-describedby="password-hint"
            />
            <Input
              id="repeat-password"
              type={isVisible ? "text" : "password"}
              className="pr-10"
              autoComplete="new-password"
              aria-label="Repeat password"
              placeholder="Repeat Password"
              required={!user}
              minLength={8}
              value={repeatPassword}
              onChange={(event) =>
                updateDraft({ repeatPassword: event.target.value })
              }
              aria-describedby="password-hint"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-0.5 right-1"
              aria-label={isVisible ? "Hide password" : "Show password"}
              aria-pressed={isVisible}
              onClick={() => updateDraft({ isVisible: !isVisible })}
            >
              {isVisible ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          <p id="password-hint" className="text-xs text-muted-foreground">
            {user
              ? "For security reasons, current password cannot be shown."
              : "At least 8 characters."}
          </p>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!isDirty || isPending}>
          {isPending ? "Saving..." : user ? "Save changes" : "Create user"}
        </Button>
      </div>
    </form>
  );
}
