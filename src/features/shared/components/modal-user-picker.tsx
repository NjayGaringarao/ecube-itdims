"use client";

import { User } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ListItemSmall from "@/components/ui/list-item-small";

type PickerUser = { id: string; name: string; username: string };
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
      description="Choose a user to add."
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <Label htmlFor="user-picker-search">Search users</Label>
          <Input
            id="user-picker-search"
            placeholder="Search by name, username, or ID"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((user) => (
            <ListItemSmall
              key={user.id}
              title={user.name}
              subtitle={[user.username]}
              icon={<User className="size-6 text-background" />}
              onClick={() => onSelect(user)}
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
