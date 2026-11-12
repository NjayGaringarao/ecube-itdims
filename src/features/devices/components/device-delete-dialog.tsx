"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDevices } from "@/features/devices/context/use-devices";

export function DeviceDeleteDialog() {
  const { selected, deleting, setDeleting, deleteDevice } = useDevices();
  return (
    <ConfirmDialog
      open={deleting}
      onOpenChange={setDeleting}
      title="Delete device?"
      description={
        selected
          ? `Remove ${selected.brand} ${selected.model} (${selected.serial_no}) from this preview?`
          : undefined
      }
      confirmLabel="Delete device"
      confirmVariant="destructive"
      onConfirm={deleteDevice}
    />
  );
}
