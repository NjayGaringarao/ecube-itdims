"use client";

import { Plus } from "lucide-react";
import ListItem from "@/components/ui/list-item";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Select } from "@/components/ui/select";
import { userStatuses } from "@/features/users/constant/users";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { Input } from "@/components/ui/input";
import { useUsers } from "@/features/users/context/use-users";
import { UserPictureThumbnail } from "@/features/shared/components/user-picture-thumbnail";
import { cn } from "@/utils/style";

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
    <div className="relative flex h-full min-h-0 flex-col border-r border-foreground/10">
      <div
        className={cn(
          "absolute inset-x-0 top-0 z-10 p-4",
          "flex flex-col gap-2",
          "border-b border-foreground/10 bg-background/30 backdrop-blur-sm",
        )}
      >
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search users"
            placeholder="Search users by name or username"
            className="min-w-0 flex-1"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
          <Button
            className="shrink-0"
            disabled={isPending}
            onClick={onCreate}
            title="Create user"
            aria-label="Create user"
          >
            <Plus />
          </Button>
        </div>
        <div className="grid grid-cols-3 md:grid-cols-4 items-center gap-2">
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
      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto px-4 pt-30 pb-4",
          "grid grid-cols-1 content-start gap-0.5 sm:grid-cols-2 lg:grid-cols-1",
        )}
      >
        {filtered.map((user) => (
          <ListItem
            key={user.id}
            title={user.name}
            subtitle={`${
              roles.find((role) => role.id === user.role)?.type ??
              "Unknown role"
            } | ${enumLabel(user.status)}`}
            icon={
              <UserPictureThumbnail
                key={user.picture_file_id}
                fileId={user.picture_file_id}
              />
            }
            isSelected={selectedId === user.id}
            onClick={() => {
              onSelect(user);
            }}
          />
        ))}
        {isLoading && (
          <Loading label="Loading users" className="col-span-full" />
        )}
        {listError && (
          <div
            role="alert"
            className="col-span-full p-4 text-sm text-destructive"
          >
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
