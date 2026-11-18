"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import ListItemSmall from "@/components/ui/list-item-small";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDashboard } from "@/features/dashboard/context/use-dashboard";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export const ModalAvailableDevices = () => {
  const {
    selectedType,
    selectedDevices,
    deviceSearch,
    setDeviceSearch,
    devicesLoading,
    devicesLoadingMore,
    devicesFailed,
    devicesHaveMore,
    loadMoreDevices,
    close,
    restoreFocus,
  } = useDashboard();
  const label = selectedType ? enumLabel(selectedType) : "Device";
  return (
    <AppDialog
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus();
      }}
      open={selectedType !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={`${label}`}
      description="Unbundled devices with inventory status."
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <Input
          type="search"
          aria-label="Search available devices"
          placeholder="Search by ID, brand, model, or serial number"
          maxLength={120}
          value={deviceSearch}
          onChange={(event) => setDeviceSearch(event.target.value)}
        />
        <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
          {selectedDevices.map((device) => (
            <ListItemSmall
              key={device.id}
              title={deviceLabel(device)}
              subtitle={[device.serial_no ?? "Not specified"]}
              icon={<DeviceIcon type={device.type} />}
              annotations={
                <span className="text-[10px] text-muted-foreground">
                  {enumLabel(device.condition)}
                </span>
              }
              listType="modal"
            />
          ))}
        </div>
        {(devicesLoading || devicesLoadingMore) && (
          <p
            role="status"
            className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground"
          >
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            Loading devices...
          </p>
        )}
        {!devicesLoading && !devicesFailed && !selectedDevices.length && (
          <div className="py-10 text-center" role="status">
            <p className="font-medium">
              {deviceSearch.trim()
                ? "No matching devices"
                : "No available devices"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {deviceSearch.trim()
                ? "Try a different search."
                : "There are no unbundled inventory devices of this type."}
            </p>
          </div>
        )}
        {devicesHaveMore && (
          <Button
            type="button"
            variant="outline"
            disabled={devicesLoading || devicesLoadingMore}
            onClick={loadMoreDevices}
          >
            Load more
          </Button>
        )}
        <p role="status" className="text-xs text-muted-foreground">
          {selectedDevices.length} devices loaded
        </p>
      </div>
    </AppDialog>
  );
};
