"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import ListItemSmall from "@/components/ui/list-item-small";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDashboard } from "@/features/dashboard/context/use-dashboard";

export function ModalAvailableDevices() {
  const {
    selectedType,
    selectedDevices,
    deviceSearch,
    setDeviceSearch,
    filteredDevices,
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
      description={`${selectedDevices.length} available/unbundled ${selectedDevices.length === 1 ? "device" : "devices"}.`}
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <Input
          type="search"
          aria-label="Search available devices"
          placeholder="Search by ID, brand, model, or serial number"
          value={deviceSearch}
          onChange={(event) => setDeviceSearch(event.target.value)}
        />
        <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
          {filteredDevices.map((device) => (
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
        {!filteredDevices.length && (
          <div className="py-10 text-center" role="status">
            <p className="font-medium">
              {selectedDevices.length
                ? "No matching devices"
                : "No available devices"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedDevices.length
                ? "Try a different search."
                : "There are no unbundled inventory devices of this type."}
            </p>
          </div>
        )}
      </div>
    </AppDialog>
  );
}
