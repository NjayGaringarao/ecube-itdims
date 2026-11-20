"use client";

import { UserPlus } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { userStatuses } from "@/features/users/constant/users";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { Input } from "@/components/ui/input";
import { useUsers } from "@/features/users/context/use-users";
import { UserPictureThumbnail } from "./user-picture-thumbnail";

export function UsersList() {
  const {
    statusFilter,
    setStatusFilter,
    loading,
    pending,
    listError,
    nextCursor,
    loadMore,
    retry,
    filtered,
    roles,
    query,
    role,
    selectedId,
    setQuery: onQueryChange,
    setRole: onRoleChange,
    selectUser: onSelect,
    openCreate: onCreate,
    clearFilters: onClearFilters,
  } = useUsers();
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Users</h2>
        <Button
          disabled={pending}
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
      <div className="flex flex-wrap items-center gap-2 -mt-2">
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by user role"
          value={role}
          onChange={(event) => onRoleChange(event.target.value)}
        >
          <option value="all">All roles</option>
          {roles.map((item) => (
            <option key={item.id} value={item.id}>
              {item.type}
            </option>
          ))}
        </Select>
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by user status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>
          {userStatuses.map((value) => (
            <option key={value} value={value}>
              {enumLabel(value)}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto pb-4">
        {filtered.map((user) => (
          <ListItemSmall
            key={user.id}
            title={user.name}
            subtitle={`${
              roles.find((role) => role.id === user.role)?.type ??
              "Unknown role"
            } | ${enumLabel(user.status)}`}
            icon={<UserPictureThumbnail key={user.picture_file_id} fileId={user.picture_file_id} />}
            isSelected={selectedId === user.id}
            onClick={() => {
              onSelect(user);
            }}
          />
        ))}
        {loading && <p role="status">Loading users...</p>}
        {listError && (
          <div role="alert">
            <p>{listError}</p>
            <Button variant="outline" onClick={retry}>
              Retry
            </Button>
          </div>
        )}
        {nextCursor && !listError && (
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => void loadMore()}
          >
            Load more
          </Button>
        )}
        {!filtered.length && !loading && !listError && (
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
        Showing {filtered.length} users{nextCursor ? " (more available)" : ""}
      </p>
    </div>
  );
}
