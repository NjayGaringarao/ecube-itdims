"use client";

import { UserRound, UserPlus } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { FilterChipGroup } from "@/components/ui/filter-chip-group";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { User, Role } from "@/features/users/lib/types";

type UsersListProps = {
  users: User[];
  filtered: User[];
  roles: Role[];
  query: string;
  role: string;
  selectedId: string | null;
  onQueryChange: (value: string) => void;
  onRoleChange: (value: string) => void;
  onSelect: (user: User) => void;
  onCreate: () => void;
  onClearFilters: () => void;
};

export function UsersList({ users, filtered, roles, query, role, selectedId, onQueryChange, onRoleChange, onSelect, onCreate, onClearFilters }: UsersListProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
  <div className="flex items-center justify-between gap-3">
    <h2 className="text-xl font-semibold">Users</h2>
    <Button
      size="sm"
      onClick={() => {
        onCreate();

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
    onChange={(event) => onQueryChange(event.target.value)}
  />
  <FilterChipGroup
    value={role}
    onChange={onRoleChange}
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
            {roles.find((role) => role.id === user.roleId)?.type ?? "Unknown role"}
          </span>
        }
        isSelected={
          selectedId === user.id
        }
        onClick={() => {
          onSelect(user);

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
            onClearFilters();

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
  );
}

