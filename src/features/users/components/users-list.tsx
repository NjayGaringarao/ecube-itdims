"use client";

import { UserPlus } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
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
    isLoading,
    isLoadingMore,
    isPending,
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
    <div className="flex h-full min-h-0 flex-col">
      <div className="w-full shrink-0 p-4">
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search users"
            placeholder="Search users by name or username"
            className="min-w-0 flex-1"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
          <Button className="shrink-0" disabled={isPending} onClick={onCreate}>
            <UserPlus />
            Create user
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-1">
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
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-0.5 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-1">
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
        {isLoading && <Loading label="Loading users" className="col-span-full" />}
        {listError && (
          <div role="alert" className="col-span-full p-4 text-sm text-destructive">
            <p>{listError}</p>
            <Button variant="outline" onClick={retry}>
              Retry
            </Button>
          </div>
        )}
        {nextCursor && !listError && (
          <LoadMoreButton
            className="col-span-full mt-2 h-14"
            loading={isLoadingMore}
            disabled={isLoading}
            onClick={() => void loadMore()}
          />
        )}
        {!filtered.length && !isLoading && !isLoadingMore && !listError && (
          <div className="col-span-full py-12 text-center">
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
    </div>
  );
}
