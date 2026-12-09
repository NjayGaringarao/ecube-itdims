"use client";

import { Package } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import { useBundles } from "@/features/bundles/context/use-bundles";
import { BundlesList } from "./bundles-list";
import { BundleProfile } from "./bundle-profile";
import { BundleForm } from "./bundle-form";
import { ActionReasonDialog } from "@/features/shared/components/action-reason-dialog";

const BundlesManagement = () => {
  const {
    selected,
    mode,
    cancelForm,
    close,
    isReasonDialogOpen,
    cancelReason,
    confirmReason,
    isPending,
  } = useBundles();

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={<BundlesList />}
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Package className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a bundle</p>
            <p className="mt-1 text-sm">View its assigned users and devices.</p>
          </div>
        }
        panel={{
          open: mode !== null,
          variant: "floating-medium",
          title:
            mode === "create"
              ? "Create bundle"
              : mode === "edit"
                ? "Edit bundle"
                : (selected?.name ?? "Bundle details"),
          description:
            mode === "create"
              ? "Give the bundle a unique name. Users and devices can be added optionally."
              : undefined,
          onOpenChange: (open) => {
            if (open) return;
            if (mode === "create" || mode === "edit") cancelForm();
            close();
          },
          content:
            mode === "view" && selected ? (
              <BundleProfile key={selected.id} />
            ) : mode === "create" || mode === "edit" ? (
              <BundleForm />
            ) : null,
        }}
      />
      <ActionReasonDialog
        open={isReasonDialogOpen}
        isPending={isPending}
        onCancel={cancelReason}
        onConfirm={confirmReason}
      />
    </div>
  );
};

export default BundlesManagement;
