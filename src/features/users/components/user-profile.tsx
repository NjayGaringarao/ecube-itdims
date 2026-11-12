"use client";

import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import type { User, Role } from "@/features/users/lib/types";

type UserProfileProps = { user: User; roles: Role[]; onEdit: () => void };

export function UserProfile({ user, roles, onEdit }: UserProfileProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="User ID" value={user.id} />
        <FieldView label="Full name" value={user.name} />
        <FieldView
          label="Role"
          value={roles.find((role) => role.id === user.roleId)?.type ?? "Unknown role"}
        />
        <FieldView label="Username" value={user.username} />
      </div>
      <div className="flex flex-row gap-2 self-end">
        <Button variant="outline" onClick={onEdit}>Edit user</Button>
        <Button variant="destructive">Delete user</Button>
      </div>
    </div>
  );
}
