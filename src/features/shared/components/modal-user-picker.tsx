"use client";

import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import ListItem from "@/components/ui/list-item";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { UserPictureThumbnail } from "@/features/shared/components/user-picture-thumbnail";
import type { User as UserRecord } from "@/features/users/lib/types";

type PickerUser = Pick<UserRecord, "id" | "name" | "username" | "role"> & {
  picture_file_id?: string | null;
};
type Props<T> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: T[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (user: T) => void;
};

export function ModalUserPicker<T extends PickerUser>({
  open,
  onOpenChange,
  users,
  query,
  onQueryChange,
  onSelect,
}: Props<T>) {
  const filtered = users.filter((user) =>
    `${user.name} ${user.username} ${user.id}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add user"
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <Input
          id="user-picker-search"
          aria-label="Search users"
          placeholder="Search by name, username, or ID"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-0.5">
          {filtered.map((user) => (
            <ListItem
              key={user.id}
              title={user.name}
              subtitle={[enumLabel(user.role)]}
              icon={
                <UserPictureThumbnail
                  key={user.picture_file_id}
                  fileId={user.picture_file_id ?? null}
                />
              }
              onClick={() => onSelect(user)}
              listType="modal"
            />
          ))}
        </div>
        {!filtered.length && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No users match your search.
          </p>
        )}
      </div>
    </AppDialog>
  );
}
