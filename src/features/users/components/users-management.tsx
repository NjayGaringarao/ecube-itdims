"use client";

import { useEffect } from "react";
import { useUsers } from "@/features/users/context/use-users";
import { Users } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import { Loading } from "@/components/ui/loading";


import { UsersList } from "@/features/users/components/users-list";
import { UserProfile } from "@/features/users/components/user-profile";
import { UserForm } from "@/features/users/components/user-form";
import { UserPictureEditor } from "@/features/users/components/user-picture-editor";

export default function UsersManagement() {
  const {
    mode,
    selected,
    selectedId,
    selectedIdFromUrl,
    isDetailLoading,
    actionError,
    selectUserById,
    cancelForm,
    close,
  } = useUsers();

  useEffect(() => {
    if (!selectedIdFromUrl) return;
    if (
      selectedId === selectedIdFromUrl &&
      (selected || isDetailLoading || actionError)
    ) return;
    selectUserById(selectedIdFromUrl);
  }, [
    actionError,
    isDetailLoading,
    selectUserById,
    selected,
    selectedId,
    selectedIdFromUrl,
  ]);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={
          <UsersList />
        }
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Users className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a user</p>
            <p className="mt-1 text-sm">
              View their profile and manage their account.
            </p>
          </div>
        }
        panel={{
          open: mode !== null,
          title:
            mode === "create"
              ? "Create user"
              : mode === "edit"
                ? "Edit user"
                : (selected?.name ?? "User details"),
          description:
            mode === "create"
              ? "Set up a profile and sign-in credentials."
              : undefined,
          onOpenChange: (open) => {
            if (open) return;
            if (mode === "create" || mode === "edit") cancelForm();
            close();
          },
          content:

            mode === "view" && isDetailLoading && !selected ? (
              <Loading label="Loading user details" className="min-h-24" />
            ) : mode === "view" && actionError && !selected ? (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            ) : mode === "view" && selected ? (
              <UserProfile />
            ) : mode === "edit" && selected ? (
              <div key={selected.id} className="flex flex-col gap-4">
                <UserPictureEditor />
                <UserForm />
              </div>
            ) : mode === "create" ? (
              <UserForm key="create" />
            ) : null,
        }}
      />
    </div>
  );
}
