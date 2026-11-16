"use client";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDevices } from "@/features/devices/context/use-devices";

export const DeviceDeleteDialog = () => {
  const {
    selected,
    deleting,
    setDeleting,
    deleteDevice,
    pending,
    recoveryRequired,
    detailError,
    refreshDetail,
  } = useDevices();
  return (
    <ConfirmDialog
      open={deleting}
      onOpenChange={setDeleting}
      title="Delete device?"
      description={
        selected ? (
          <>
            {`Remove ${selected.brand} ${selected.model} (${selected.serial_no}) from inventory?`}
            {detailError && (
              <>
                <br />
                <span role="alert">{detailError}</span>
                <br />
                <button
                  type="button"
                  disabled={pending}
                  onClick={refreshDetail}
                >
                  Reload details before confirming again
                </button>
              </>
            )}
          </>
        ) : undefined
      }
      confirmLabel="Delete device"
      confirmVariant="destructive"
      onConfirm={deleteDevice}
      isLoading={pending || recoveryRequired}
    />
  );
};
