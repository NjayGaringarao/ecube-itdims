"use client";

import { useEffect, useState } from "react";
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
import { searchBundles } from "../actions/search-bundles";
import { listBorrowableDevices } from "../actions/list-borrowable-devices";
import type { BorrowBundle } from "../lib/types";
import { useBorrows } from "../context/use-borrows";
import { Label } from "@/components/ui/label";

const inventory = { id: "inventory", name: "Unallocated inventory", users: [] };

export function BorrowForm({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    source, chooseSource, devices, chooseDevice, removeDevice, receiver, setReceiver, isPending, isUncertain, create, discardDraft,
  } = useBorrows();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [bundlePicker, setBundlePicker] = useState<"source" | "receiver" | null>(null);
  const [bundleQuery, setBundleQuery] = useState("");

  const [inventorySearch, setInventorySearch] = useState<{
    query: string;
    result: Awaited<ReturnType<typeof searchBundles>>;
  } | null>(null);
  const inventoryQuery = bundleQuery.trim();
  const isOriginPicker = bundlePicker === "source";

  const [selectedOrigin, setSelectedOrigin] = useState<BorrowBundle | null>(null);
  const [selectedReceiver, setSelectedReceiver] = useState<BorrowBundle | null>(null);
  const [deviceRead, setDeviceRead] = useState<{
    source: string | null;
    result: Awaited<ReturnType<typeof listBorrowableDevices>>;
  } | null>(null);
  const [deviceRetry, setDeviceRetry] = useState(0);

  useEffect(() => {
    if (!open || source === undefined || isPending) return;
    let active = true;
    void listBorrowableDevices(source).then((result) => {
      if (active) setDeviceRead({ source, result });
    });
    return () => { active = false; };
  }, [open, source, isPending, deviceRetry]);

  useEffect(() => {
    if (!open || !bundlePicker) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const result = await searchBundles(inventoryQuery, {
        include_unallocated: isOriginPicker,
        require_eligible_devices: isOriginPicker,
      });
      if (active) setInventorySearch({ query: inventoryQuery, result });
    }, inventoryQuery ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, bundlePicker, isOriginPicker, inventoryQuery]);

  function close() {
    if (isPending) return;
    discardDraft();
    onOpenChange(false);
  }

  const deviceResult = deviceRead?.source === source ? deviceRead?.result : null;
  const eligibleDevices = deviceResult?.ok ? deviceResult.data.filter((device) =>
    !devices.some((selected) => selected.id === device.id),
  ) : [];
  const searchResult = inventorySearch?.query === inventoryQuery ? inventorySearch.result : null;
  const originId = source === null ? inventory.id : source;
  const origin = source !== undefined && selectedOrigin?.id === originId ? selectedOrigin : null;
  const receivingBundle = selectedReceiver?.id === receiver ? selectedReceiver : null;
  const visibleBundles = searchResult?.ok ? searchResult.bundles.filter((bundle) =>
    isOriginPicker || bundle.id !== source,
  ) : [];
  if (isOriginPicker && searchResult?.ok && searchResult.include_unallocated) {
    visibleBundles.unshift(inventory);
  }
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
              description="Select a bundle or unallocated inventory"
              onClick={() => {
                setBundleQuery("");
                setInventorySearch(null);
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
                title={deviceResult?.ok === false ? "Retry device load" : "Add device"}
                description={source === undefined ? "Choose an origin first" : deviceResult?.ok === false
                  ? deviceResult.error : !deviceResult ? "Loading borrowable devices…"
                  : eligibleDevices.length ? "Choose from the selected origin" : "No more eligible devices"}
                disabled={deviceResult?.ok !== false && !eligibleDevices.length}
                onClick={() => {
                  if (deviceResult?.ok === false) {
                    setDeviceRead(null);
                    setDeviceRetry((attempt) => attempt + 1);
                    return;
                  }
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
              description={!devices.length ? "Add a device first" : undefined}
              disabled={!devices.length}
              onClick={() => {
                setBundleQuery("");
                setInventorySearch(null);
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
        emptyMessage={searchResult === null ? "Searching bundles…" : searchResult.ok
          ? "No eligible bundles match your search." : searchResult.error}
        bundles={visibleBundles}
        filterLocally={false}
        selectedBundleId={bundlePicker === "source" ? originId : receiver}
        searchPlaceholder="Search by bundle name, bundle ID, or device ID"
        query={bundleQuery}
        onQueryChange={(value) => {
          if (value.trim() !== inventoryQuery) setInventorySearch(null);
          setBundleQuery(value.slice(0, 120));
        }}
        onSelect={(bundle) => {
          if (isOriginPicker) {
            setSelectedOrigin(bundle);
            setDeviceRead(null);
            chooseSource(bundle.id === inventory.id ? null : bundle.id);
          } else {
            setSelectedReceiver(bundle);
            setReceiver(bundle.id);
          }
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
