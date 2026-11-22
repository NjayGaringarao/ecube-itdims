"use client";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Monitor } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import { useDevices } from "@/features/devices/context/use-devices";
import { DevicesList } from "./devices-list";
import { DeviceProfile } from "./device-profile";
import { DeviceForm } from "./device-form";
import { DeviceDeleteDialog } from "./device-delete-dialog";
const DevicesManagement = () => {
  const {
    selected,
    mode,
    close,
    isDetailLoading,
    detailError,
    refreshDetail,
    isPending,
    isRecoveryRequired,
  } = useDevices();

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={<DevicesList />}
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Monitor className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a device</p>
            <p className="mt-1 text-sm">
              View its details and manage its inventory record.
            </p>
          </div>
        }
        panel={{
          open: mode !== null,
          title:
            mode === "create"
              ? "Create device"
              : mode === "edit"
                ? "Edit device"
                : selected
                  ? deviceLabel(selected)
                  : "Device details",
          description:
            mode === "create" ? "Add a device to inventory." : undefined,
          onOpenChange: (open) => {
            if (!open) close();
          },
          content: (
            <>
              {isDetailLoading && (
                <Loading label="Loading device details" className="min-h-24" />
              )}
              {detailError && (
                <p role="alert" className="text-sm text-destructive">
                  {detailError}
                </p>
              )}
              {(mode !== "create" || isRecoveryRequired) && (
                <Button
                  variant="outline"
                  disabled={isPending || isDetailLoading}
                  onClick={refreshDetail}
                >
                  Reload details
                </Button>
              )}
              {mode === "view" && selected ? (
                <DeviceProfile />
              ) : mode === "create" || (mode === "edit" && selected) ? (
                <DeviceForm />
              ) : null}
            </>
          ),
        }}
      />
      <DeviceDeleteDialog />
    </div>
  );
};
export default DevicesManagement;
