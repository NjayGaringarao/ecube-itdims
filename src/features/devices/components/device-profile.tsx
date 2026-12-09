"use client";
import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDevices } from "@/features/devices/context/use-devices";
export const DeviceProfile = () => {
  const {
    selected: device,
    openEdit,
    requestDelete,
    isPending,
    isDetailLoading,
    detailError,
    notice,
  } = useDevices();
  if (!device) return null;
  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <p role="status" className="text-sm text-accent-foreground">
          {notice}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="Device ID" value={device.id} />
        <FieldView label="Type" value={enumLabel(device.type)} />
        <FieldView label="Brand" value={device.brand ?? "Not specified"} />
        <FieldView label="Model" value={device.model ?? "Not specified"} />
        <FieldView label="Serial number" value={device.serial_no ?? "Not specified"} />
        <FieldView label="Condition" value={enumLabel(device.condition)} />
        <FieldView label="Official bundle" value={device.bundle?.name ?? "Unassigned"} />
        {device.currentBorrow && (
          <FieldView label="Borrowed by" value={device.currentBorrow.receivingBundleName} />
        )}
        <FieldView label="Status" value={enumLabel(device.status)} />
        <div className="col-span-full space-y-1">
          <p className="text-xs uppercase tracking-wide text-foreground/60">
            Remarks
          </p>
          <p className="text-sm font-medium wrap-break-word whitespace-pre-wrap">
            {device.remarks ?? "No remarks"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 self-end">
        <Button
          variant="outline"
          onClick={openEdit}
          disabled={isPending || isDetailLoading || !!detailError}
        >
          Edit device
        </Button>
        <Button
          variant="destructive"
          onClick={requestDelete}
          disabled={isPending || isDetailLoading || !!detailError}
        >
          Delete device
        </Button>
      </div>
    </div>
  );
};
