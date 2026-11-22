"use client";

import { useRef, useState } from "react";
import { Boxes, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadBundles } from "@/features/bundles/actions/load-bundles";
import { listDevices } from "@/features/devices/actions/list-devices";
import {
  ModalInventoryPicker,
  type InventoryPickerLoader,
} from "@/features/shared/components/modal-inventory-picker";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { addStickerQueueItems } from "../actions/add-sticker-queue-items";
import { useStickerPrinting } from "../context/use-sticker-printing";

const loadDeviceItems: InventoryPickerLoader<string[]> = async (query, after) => {
  const result = await listDevices({
    query, after, type: "all", status: "all", availability: "all",
  });
  if (!result.ok) return result;
  return {
    ok: true,
    next: result.next,
    items: result.devices.map((device) => ({
      id: device.id,
      title: deviceLabel(device),
      subtitle: [device.bundle?.name ?? "Unassigned"],
      icon: <DeviceIcon type={device.type} />,
      value: [device.id],
    })),
  };
};

const loadBundleItems: InventoryPickerLoader<string[]> = async (query, after) => {
  const result = await loadBundles({ query, after, filter: "all" });
  if (!result.ok) return result;
  const pageIds = result.pageIds.slice(0, 25);
  return {
    ok: true,
    next: result.pageIds.length > 25 ? pageIds[24] : null,
    items: result.state.bundles
      .filter((bundle) => pageIds.includes(bundle.id))
      .map((bundle) => {
        const devices = result.state.devices
          .filter((device) => device.bundle_id === bundle.id)
          .map((device) => device.id);
        return {
          id: bundle.id,
          title: bundle.name,
          subtitle: [`${devices.length} official ${devices.length === 1 ? "device" : "devices"}`],
          icon: <Boxes className="size-6 text-background" />,
          value: devices,
          isDisabled: devices.length === 0,
        };
      }),
  };
};

export function StickerQueueAddItem() {
  const { isPending, reload } = useStickerPrinting();
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);

  const addItems = async (deviceIds: string[]) => {
    if (isAdding || isPending) return;
    setIsAdding(true);
    setError("");
    try {
      const result = await addStickerQueueItems(deviceIds);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (!result.data.added.length) {
        setError("These stickers are already in the queue.");
        return;
      }
      setIsOpen(false);
      reload();
    } catch {
      setError("Unable to add stickers. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        className="h-auto min-h-20 w-full rounded-sm border-dashed"
        disabled={isPending}
        onClick={() => {
          setError("");
          setIsOpen(true);
        }}
      >
        <Plus />
        Add item
      </Button>
      {isOpen && (
        <ModalInventoryPicker
          open={isOpen}
          onOpenChange={(open) => {
            if (!isAdding) setIsOpen(open);
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
          title="Add item"
          loadDevices={loadDeviceItems}
          loadBundles={loadBundleItems}
          onAdd={(selections) => void addItems([...new Set(selections.flat())])}
          isPending={isAdding || isPending}
          error={error}
        />
      )}
    </>
  );
}
