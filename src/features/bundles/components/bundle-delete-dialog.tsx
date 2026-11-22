"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBundles } from "@/features/bundles/context/use-bundles";

export const BundleDeleteDialog = () => {
  const { selected, isPending, error, isDeleting, setIsDeleting, deleteBundle } =
    useBundles();
  return (
    <ConfirmDialog
      open={isDeleting}
      onOpenChange={setIsDeleting}
      title="Delete bundle?"
      description={
        error ||
        (selected
          ? `Remove ${selected.name}? The user and device records will remain.`
          : undefined)
      }
      isLoading={isPending}
      confirmLabel="Delete bundle"
      confirmVariant="destructive"
      onConfirm={deleteBundle}
    />
  );
};
