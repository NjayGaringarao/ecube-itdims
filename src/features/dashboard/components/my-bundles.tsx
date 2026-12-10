"use client";

import { LocateOff } from "lucide-react";
import ListItem from "@/components/ui/list-item";
import { AppDialog } from "@/components/ui/app-dialog";
import FieldView from "@/components/ui/field-view";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Toast } from "@/components/ui/toast";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useUserDashboard } from "../context/use-user-dashboard";
import type { DashboardBorrow, DashboardDevice } from "../lib/types";
import { MyBundleRoomMap } from "./my-bundle-room-map";

function BundleDeviceTile({
  device,
  borrowLabel,
  onSelect,
}: {
  device: DashboardDevice;
  borrowLabel?: string;
  onSelect: (device: DashboardDevice, borrowLabel?: string) => void;
}) {
  return (
    <ListItem
      title={deviceLabel(device)}
      subtitle={
        borrowLabel
          ? [device.serial_no ?? "Not specified", borrowLabel]
          : [device.serial_no ?? "Not specified"]
      }
      icon={<DeviceIcon type={device.type} />}
      annotations={
        <span className="text-[10px] text-muted-foreground">
          {enumLabel(device.condition)}
        </span>
      }
      onClick={() => onSelect(device, borrowLabel)}
    />
  );
}

function BundleBorrowSection({
  title,
  borrows,
  onSelectDevice,
}: {
  title: "Borrow In" | "Borrowed Out";
  borrows: DashboardBorrow[];
  onSelectDevice: (device: DashboardDevice, borrowLabel?: string) => void;
}) {
  if (!borrows.length) return null;
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 md:grid-cols-2 xl:grid-cols-3">
        {borrows.map(({ device, counterpart }) => (
          <BundleDeviceTile
            key={device.id}
            device={device}
            onSelect={onSelectDevice}
            borrowLabel={
              title === "Borrow In"
                ? `From ${counterpart ?? "unallocated inventory"}`
                : `To ${counterpart}`
            }
          />
        ))}
      </div>
    </section>
  );
}

export const MyBundles = () => {
  const {
    bundles,
    selectedDevice,
    selectDeviceForDetails,
    closeDeviceDetails,
    isLoading,
    isLoadingMore,
    isFailed,
    isMoreAvailable,
    loadMore,
    notification,
    dismissNotification,
  } = useUserDashboard();
  return (
    <section className="flex flex-col gap-2" aria-labelledby="my-bundles-title">
      <h1
        id="my-bundles-title"
        className="text-xl text-muted-foreground font-semibold"
      >
        My Device Deployment
      </h1>

      <div
        className="flex flex-col gap-2"
        aria-busy={isLoading || isLoadingMore}
      >
        {bundles.map((bundle) => (
          <div
            key={bundle.id}
            role="region"
            aria-label={`Bundle ${bundle.name}`}
            className="border-border rounded-sm border bg-surface shadow-sm"
          >
            <div className="flex h-[40vh] md:h-[60vh] w-full flex-col items-center justify-center bg-foreground/5">
              {bundle.deployment ? (
                <MyBundleRoomMap bundle={bundle} />
              ) : (
                <div className="flex items-center gap-2 text-base text-muted-foreground">
                  <LocateOff aria-hidden size={32} />
                  <p>Not Deployed</p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 p-4 bg-foreground/5 border-t border-border">
              <h2 className="text-lg font-semibold">{bundle.name}</h2>

              <section
                aria-label={`Devices in ${bundle.name}`}
                className="space-y-3"
              >
                <h3 className="text-sm font-medium">Devices</h3>
                {!!bundle.devices.length && (
                  <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 md:grid-cols-2 xl:grid-cols-3">
                    {bundle.devices.map((device) => (
                      <BundleDeviceTile
                        key={device.id}
                        device={device}
                        onSelect={selectDeviceForDetails}
                      />
                    ))}
                  </div>
                )}
                {!bundle.devices.length && (
                  <p className="text-sm text-muted-foreground">
                    {bundle.borrowedOut.length
                      ? "All assigned devices are borrowed out."
                      : "No devices linked."}
                  </p>
                )}
              </section>
              <BundleBorrowSection
                title="Borrow In"
                borrows={bundle.borrowedIn}
                onSelectDevice={selectDeviceForDetails}
              />
              <BundleBorrowSection
                title="Borrowed Out"
                borrows={bundle.borrowedOut}
                onSelectDevice={selectDeviceForDetails}
              />
            </div>
          </div>
        ))}
        {isLoading && (
          <Loading label="Loading your bundles" className="min-h-24" />
        )}
        {!isLoading && !isLoadingMore && !isFailed && !bundles.length && (
          <p
            role="status"
            className="py-10 text-center text-sm text-muted-foreground"
          >
            No bundles are linked to your account.
          </p>
        )}
      </div>
      {isMoreAvailable && (
        <LoadMoreButton
          loading={isLoadingMore}
          disabled={isLoading}
          onClick={loadMore}
        />
      )}

      {notification && (
        <Toast
          key={notification.id}
          variant="error"
          message={notification.message}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
      <AppDialog
        open={selectedDevice !== null}
        onOpenChange={(open) => {
          if (!open) closeDeviceDetails();
        }}
        title={
          selectedDevice ? deviceLabel(selectedDevice.device) : "Device details"
        }
        variant="floating-medium"
      >
        {selectedDevice && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-4">
              <FieldView label="Device ID" value={selectedDevice.device.id} />
              <FieldView
                label="Type"
                value={enumLabel(selectedDevice.device.type)}
              />
              <FieldView
                label="Brand"
                value={selectedDevice.device.brand ?? "Not specified"}
              />
              <FieldView
                label="Model"
                value={selectedDevice.device.model ?? "Not specified"}
              />
              <FieldView
                label="Serial number"
                value={selectedDevice.device.serial_no ?? "Not specified"}
              />
              <FieldView
                label="Condition"
                value={enumLabel(selectedDevice.device.condition)}
              />
              <FieldView
                label="Status"
                value={enumLabel(selectedDevice.device.status)}
              />
              {selectedDevice.borrowLabel && (
                <FieldView
                  label="Temporary borrow"
                  value={selectedDevice.borrowLabel}
                />
              )}
            </div>
            <div className="col-span-full space-y-1 p-4 pt-0">
              <p className="text-xs uppercase tracking-wide text-foreground/60">
                Remarks
              </p>
              <p className="text-sm font-medium wrap-break-word whitespace-pre-wrap">
                {selectedDevice.device.remarks ?? "No remarks"}
              </p>
            </div>
          </>
        )}
      </AppDialog>
    </section>
  );
};
