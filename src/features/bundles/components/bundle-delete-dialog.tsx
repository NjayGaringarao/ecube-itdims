"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBundles } from "@/features/bundles/context/use-bundles";

export const BundleDeleteDialog = () => {
  const { selected, pending, error, deleting, setDeleting, deleteBundle } =
    useBundles();
  return (
    <ConfirmDialog
      open={deleting}
      onOpenChange={setDeleting}
      title="Delete bundle?"
      description={
        error ||
        (selected
          ? `Remove ${selected.name}? The user and device records will remain.`
          : undefined)
      }
      isLoading={pending}
      confirmLabel="Delete bundle"
      confirmVariant="destructive"
      onConfirm={deleteBundle}
    />
  );
};
