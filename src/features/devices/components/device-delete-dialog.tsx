"use client";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDevices } from "@/features/devices/context/use-devices";

export const DeviceDeleteDialog = () => {
  const {
    selected,
    isDeleting,
    setIsDeleting,
    deleteDevice,
    isPending,
    isRecoveryRequired,
    detailError,
    refreshDetail,
  } = useDevices();
  return (
    <ConfirmDialog
      open={isDeleting}
      onOpenChange={setIsDeleting}
      title="Delete device?"
      description={
        selected ? (
          <>
            {`Remove ${deviceLabel(selected)} (${selected.serial_no ?? "Not specified"}) from inventory?`}
            {detailError && (
              <>
                <br />
                <span role="alert">{detailError}</span>
                <br />
                <button
                  type="button"
                  disabled={isPending}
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
      isLoading={isPending || isRecoveryRequired}
    />
  );
};
