"use client";

import { Monitor } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import { useDevices } from "@/features/devices/context/use-devices";
import { DevicesList } from "./devices-list";
import { DeviceProfile } from "./device-profile";
import { DeviceForm } from "./device-form";
import { DeviceDeleteDialog } from "./device-delete-dialog";

export default function DevicesManagement() {
  const { selected, mode, close } = useDevices();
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
                  ? `${selected.brand} ${selected.model}`
                  : "Device details",
          description:
            mode === "create"
              ? "Add a device to the inventory preview."
              : undefined,
          onOpenChange: (open) => {
            if (!open) close();
          },
          content:
            mode === "view" && selected ? (
              <DeviceProfile />
            ) : mode === "create" || (mode === "edit" && selected) ? (
              <DeviceForm />
            ) : null,
        }}
      />
      <DeviceDeleteDialog />
    </div>
  );
}
