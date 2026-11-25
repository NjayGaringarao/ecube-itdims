"use client";

import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import { ProfilePicture } from "@/features/shared/components/profile-picture";
import { profilePictureUrl } from "@/features/shared/lib/profile-picture";
import { useUsers } from "@/features/users/context/use-users";

export function UserProfile() {
  const {
    selected: user,
    roles,
    toggleStatus,
    openEdit: onEdit,
    isPending,
    actionError,
  } = useUsers();
  if (!user) return null;
  return (
    <div className="flex flex-col gap-4">
      <ProfilePicture
        src={user.picture_file_id ? profilePictureUrl(user.picture_file_id) : null}
        alt={`Profile picture for ${user.name}`}
      />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="User ID" value={user.id} />
        <FieldView label="Full name" value={user.name} />
        <FieldView
          label="Role"
          value={
            roles.find((role) => role.id === user.role)?.type ?? "Unknown role"
          }
        />
        <FieldView label="Username" value={user.username} />
        <FieldView
          label="Status"
          value={user.status === "ACTIVE" ? "Active" : "Inactive"}
        />
      </div>
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <div className="flex flex-row gap-2 self-end">
        <Button
          variant="outline"
          disabled={isPending || !!actionError}
          onClick={onEdit}
        >
          Edit user
        </Button>
        <Button
          variant={user.status === "ACTIVE" ? "destructive" : "secondary"}
          disabled={isPending}
          onClick={toggleStatus}
        >
          {user.status === "ACTIVE" ? "Disable user" : "Activate user"}
        </Button>
      </div>
    </div>
  );
}
