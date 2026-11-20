"use client";

import { useState } from "react";
import { AddTile } from "@/components/ui/add-tile";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import ListItemSmall from "@/components/ui/list-item-small";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceTypes } from "@/features/devices/constant/devices";
import { ModalBundlePicker } from "@/features/shared/components/modal-bundle-picker";
import { ModalDevicePicker } from "@/features/shared/components/modal-device-picker";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { useBorrows } from "../context/use-borrows";

const inventory = { id: "inventory", name: "Unallocated inventory" };

export function BorrowForm({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    workspace, source, chooseSource, devices, chooseDevice, removeDevice, receiver, setReceiver, pending, uncertain, create, discardDraft,
  } = useBorrows();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [bundlePicker, setBundlePicker] = useState<"source" | "receiver" | null>(null);
  const [bundleQuery, setBundleQuery] = useState("");

  function close() {
    if (pending) return;
    discardDraft();
    onOpenChange(false);
  }

  const eligibleDevices = workspace?.devices.filter((device) =>
    device.bundle_id === source &&
    !devices.some((selected) => selected.id === device.id),
  ) ?? [];
  const sourceIds = new Set(workspace?.devices.map((device) => device.bundle_id));
  const originBundles = workspace?.bundles.filter((bundle) =>
    sourceIds.has(bundle.id) || bundle.id === source,
  ) ?? [];
  const origins = sourceIds.has(null) || source === null ? [inventory, ...originBundles] : originBundles;
  const originId = source === null ? inventory.id : source;
  const origin = origins.find((bundle) => bundle.id === originId);
  const bundles = workspace?.bundles.filter((bundle) => bundle.id !== source) ?? [];
  const receivingBundle = bundles.find((bundle) => bundle.id === receiver);
  const valid = !!origin && devices.length > 0 && !!receivingBundle;

  return (
    <AppDialog
      open={open}
      onOpenChange={(nextOpen) => { if (!nextOpen) close(); }}
      title="Create borrow"
      variant="floating-medium"
      contentClassName="p-4"
    >
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (await create()) onOpenChange(false);
      }}>
        <fieldset disabled={pending || uncertain} className="space-y-4">
          <AddTile
            title={origin ? "Change origin" : "Choose origin"}
            description={origin?.name ?? (origins.length ? "Select a bundle or unallocated inventory" : "No origins with eligible devices")}
            disabled={!origins.length}
            onClick={() => {
              setBundleQuery("");
              setBundlePicker("source");
            }}
          />

          <section className="space-y-2" aria-labelledby="borrow-device-label">
            <h3 id="borrow-device-label" className="text-sm font-medium">Devices</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {devices.map((device) => (
                <ListItemSmall
                  key={device.id}
                  title={deviceLabel(device)}
                  subtitle={[device.serial_no ?? "Not specified"]}
                  icon={<DeviceIcon type={device.type} />}
                  annotations={
                    <Button type="button" variant="ghost" onClick={() => removeDevice(device.id)}
                      aria-label={`Remove ${deviceLabel(device)}`}>
                      Remove
                    </Button>
                  }
                />
              ))}
              <AddTile
                title="Add device"
                description={source === undefined ? "Choose an origin first" : eligibleDevices.length ? "Choose from the selected origin" : "No more eligible devices"}
                disabled={!eligibleDevices.length}
                onClick={() => {
                  setQuery("");
                  setType("all");
                  setPickerOpen(true);
                }}
              />
            </div>
          </section>

          <AddTile
            title={receivingBundle ? "Change receiving bundle" : "Choose receiving bundle"}
            description={receivingBundle?.name ?? (!devices.length ? "Add a device first" : !bundles.length ? "No eligible receiving bundles" : undefined)}
            disabled={!devices.length || !bundles.length}
            onClick={() => {
              setBundleQuery("");
              setBundlePicker("receiver");
            }}
          />
        </fieldset>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || (!valid && !uncertain)}>
            {pending ? "Saving…" : uncertain ? "Retry create borrow" : "Create borrow"}
          </Button>
        </div>
      </form>

      <ModalBundlePicker
        open={bundlePicker !== null}
        onOpenChange={(nextOpen) => { if (!nextOpen) setBundlePicker(null); }}
        title={bundlePicker === "source" ? "Select origin" : "Select receiving bundle"}
        emptyMessage="No eligible bundles match your search."
        bundles={bundlePicker === "source" ? origins : bundles}
        selectedBundleId={bundlePicker === "source" ? originId : receiver}
        query={bundleQuery}
        onQueryChange={setBundleQuery}
        onSelect={(bundle) => {
          if (bundlePicker === "source") chooseSource(bundle.id === inventory.id ? null : bundle.id);
          else setReceiver(bundle.id);
          setBundlePicker(null);
        }}
      />
      <ModalDevicePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        devices={eligibleDevices}
        query={query}
        onQueryChange={setQuery}
        types={[...deviceTypes]}
        typeFilter={type}
        onTypeChange={setType}
        onSelect={(selection) => {
          chooseDevice(selection);
          setPickerOpen(false);
        }}
      />
    </AppDialog>
  );
}
