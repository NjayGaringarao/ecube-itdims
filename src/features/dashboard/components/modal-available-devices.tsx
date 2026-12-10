"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import ListItem from "@/components/ui/list-item";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDashboard } from "@/features/dashboard/context/use-dashboard";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { useRouter } from "next/navigation";

export const ModalAvailableDevices = () => {
  const {
    selectedType,
    selectedDevices,
    deviceSearch,
    setDeviceSearch,
    isDevicesLoading,
    isDevicesLoadingMore,
    isDevicesFailed,
    isMoreDevicesAvailable,
    loadMoreDevices,
    close,
    restoreFocus,
  } = useDashboard();
  const router = useRouter();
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
      title={`Available ${label}`}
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
            <ListItem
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
              onClick={() =>
                router.push(
                  `/devices?selected_id=${encodeURIComponent(device.id)}`,
                )
              }
            />
          ))}
          {isMoreDevicesAvailable && (
            <LoadMoreButton
              loading={isDevicesLoadingMore}
              disabled={isDevicesLoading}
              onClick={loadMoreDevices}
              className="w-full h-15"
            />
          )}
        </div>
        {isDevicesLoading && (
          <Loading label="Loading available devices" className="min-h-24" />
        )}
        {!isDevicesLoading &&
          !isDevicesLoadingMore &&
          !isDevicesFailed &&
          !selectedDevices.length && (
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
      </div>
    </AppDialog>
  );
};
