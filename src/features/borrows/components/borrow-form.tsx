"use client";

import { useState } from "react";
import { Boxes, X } from "lucide-react";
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
import { Label } from "@/components/ui/label";

const inventory = { id: "inventory", name: "Unallocated inventory", users: [] };

export function BorrowForm({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    workspace, source, chooseSource, devices, chooseDevice, removeDevice, receiver, setReceiver, isPending, isUncertain, create, discardDraft,
  } = useBorrows();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [bundlePicker, setBundlePicker] = useState<"source" | "receiver" | null>(null);
  const [bundleQuery, setBundleQuery] = useState("");

  function close() {
    if (isPending) return;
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
        <fieldset disabled={isPending || isUncertain} className="space-y-4">
          {origin ? (
            <div className="space-y-2">
            <Label id="borrow-device-label" >Origin</Label>
            <ListItemSmall
              title={origin.name}
              subtitle={source === null ? [] : [origin.users?.map((user) => user.name).join(", ") || "No users"]}
              icon={<Boxes className="size-6 text-background" />}
              annotations={
                <Button type="button" variant="ghost" size="icon-sm"
                aria-label={`Remove origin ${origin.name}`} onClick={() => chooseSource(undefined)}>
                  <X />
                </Button>
              }
              />
              </div>
          ) : (
            <AddTile
              title="Choose origin"
              description={origins.length ? "Select a bundle or unallocated inventory" : "No origins with eligible devices"}
              disabled={!origins.length}
              onClick={() => {
                setBundleQuery("");
                setBundlePicker("source");
              }}
            />
          )}

          <section className="space-y-2" aria-labelledby="borrow-device-label">
            <Label id="borrow-device-label" >Devices</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {devices.map((device) => (
                <ListItemSmall
                  key={device.id}
                  title={deviceLabel(device)}
                  subtitle={[device.serial_no ?? "Not specified"]}
                  icon={<DeviceIcon type={device.type} />}
                  annotations={
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeDevice(device.id)}
                      aria-label={`Remove ${deviceLabel(device)}`}>
                      <X />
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

          {receivingBundle ? (
            <div className="space-y-2">
            <Label id="borrow-device-label" >Receiving</Label>
            <ListItemSmall
              title={receivingBundle.name}
              subtitle={[receivingBundle.users?.map((user) => user.name).join(", ") || "No users"]}
              icon={<Boxes className="size-6 text-background" />}
              annotations={
                <Button type="button" variant="ghost" size="icon-sm"
                  aria-label={`Remove receiving bundle ${receivingBundle.name}`} onClick={() => setReceiver("")}>
                  <X />
                </Button>
              }
            />
            </div>
          ) : (
            <AddTile
              title="Choose receiving bundle"
              description={!devices.length ? "Add a device first" : !bundles.length ? "No eligible receiving bundles" : undefined}
              disabled={!devices.length || !bundles.length}
              onClick={() => {
                setBundleQuery("");
                setBundlePicker("receiver");
              }}
            />
          )}
        </fieldset>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending || (!valid && !isUncertain)}>
            {isPending ? "Saving…" : isUncertain ? "Retry" : "Create"}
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
