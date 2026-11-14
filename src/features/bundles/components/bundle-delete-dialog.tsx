"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBundles } from "@/features/bundles/context/use-bundles";

export function BundleDeleteDialog() {
  const { selected, deleting, setDeleting, deleteBundle } = useBundles();
  return (
    <ConfirmDialog
      open={deleting}
      onOpenChange={setDeleting}
      title="Delete bundle?"
      description={
        selected
          ? `Remove ${selected.name} from this preview? The user and device records will remain.`
          : undefined
      }
      confirmLabel="Delete bundle"
      confirmVariant="destructive"
      onConfirm={deleteBundle}
    />
  );
}
