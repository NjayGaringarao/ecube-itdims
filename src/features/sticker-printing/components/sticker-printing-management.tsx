"use client";

import { useRef, useState } from "react";
import { Boxes, Plus, Printer, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Loading } from "@/components/ui/loading";
import { Toast } from "@/components/ui/toast";
import { loadBundles } from "@/features/bundles/actions/load-bundles";
import { listDevices } from "@/features/devices/actions/list-devices";
import {
  ModalInventoryPicker,
  type InventoryPickerLoader,
} from "@/features/shared/components/modal-inventory-picker";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { addPrintCandidates } from "../actions/add-print-candidates";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { ModalPrintCandidate } from "./modal-print-candidate";
import { cn } from "@/utils/style";
import ListItemLarge from "@/components/ui/list-item-large";

const loadDeviceItems: InventoryPickerLoader<string[]> = async (
  query,
  after,
) => {
  const result = await listDevices({
    query,
    after,
    type: "all",
    status: "all",
    availability: "all",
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

const loadBundleItems: InventoryPickerLoader<string[]> = async (
  query,
  after,
) => {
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
          subtitle: [
            `${devices.length} official ${
              devices.length === 1 ? "device" : "devices"
            }`,
          ],
          icon: <Boxes className="size-6 text-background" />,
          value: devices,
          isDisabled: devices.length === 0,
        };
      }),
  };
};

export default function StickerPrintingManagement() {
  const [isClearConfirmationOpen, setIsClearConfirmationOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const {
    notice,
    dismissNotice,
    items,
    isLoading,
    query,
    total,
    isPending,
    removingId,
    error,
    select,
    remove,
    updateCopies,
    reload,
    setQuery,
    startPrint,
    clearCandidates,
  } = useStickerPrinting();

  const isSearching = query.trim().length > 0;
  const showNoSearchResults =
    !isLoading && !error && total > 0 && items.length === 0 && isSearching;

  const addItems = async (deviceIds: string[]) => {
    if (isAdding || isPending) return;
    setIsAdding(true);
    setAddError("");
    try {
      const result = await addPrintCandidates(deviceIds);
      if (!result.ok) {
        setAddError(result.error);
        return;
      }
      if (!result.data.added.length) {
        setAddError("These stickers are already print candidates.");
        return;
      }
      setIsPickerOpen(false);
      reload();
    } catch {
      setAddError("Unable to add stickers. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {/** Header */}
      <div
        className={cn(
          "sticky top-0 z-40 p-4",
          "bg-background/30 backdrop-blur-xs border-b border-border",
          "flex flex-row items-center justify-between gap-4",
        )}
      >
        <Input
          aria-label="Search print candidates"
          placeholder="Search device, user, bundle"
          className="flex-1 max-w-xl"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={isPending || total === 0}
            onClick={startPrint}
            title="Print all candidates"
          >
            <Printer />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending || removingId !== null || total === 0}
            onClick={() => setIsClearConfirmationOpen(true)}
            title="Clear all print candidates"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {/** Content */}
      <div className="w-full flex flex-col gap-6">
        {isLoading && (
          <div className="flex flex-col p-4">
            <Loading
              label="Loading print candidates"
              className="w-full min-h-40 border border-border border-dashed rounded-sm"
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-4 rounded-sm border border-destructive/40 p-4 text-sm text-destructive"
          >
            {error}{" "}
            <Button variant="outline" onClick={reload}>
              Retry
            </Button>
          </div>
        )}

        {showNoSearchResults && (
          <div className="flex flex-col p-4">
            <div className="py-12 text-center border border-border border-dashed rounded-sm">
              <p className="font-medium">
                No print candidates match your search
              </p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => setQuery("")}
              >
                Clear search
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-0.5 p-4 md:grid-cols-2 xl:grid-cols-3">
          {!isLoading &&
            items.map((item) => {
              const statusWarning =
                item.device_status === "INVENTORY"
                  ? ""
                  : ` · ${enumLabel(item.device_status)}`;
              return (
                <ListItemLarge
                  key={item.device_id}
                  title={`${item.device_id}`}
                  subtitle={[`${item.bundle_name}${statusWarning}`]}
                  icon={<DeviceIcon type={item.device_type} />}
                  onClick={() => select(item)}
                  annotations={
                    <div className="flex flex-col items-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${item.device_id} from print candidates`}
                        title="Remove from print candidates"
                        disabled={isPending || removingId === item.device_id}
                        onClick={() => remove(item.device_id)}
                      >
                        <X />
                      </Button>
                      <Input
                        key={item.copies}
                        type="number"
                        min={1}
                        max={10}
                        step={1}
                        defaultValue={item.copies}
                        aria-label={`Sticker copies for ${item.device_id}`}
                        className="h-7 w-16 px-2 text-xs"
                        disabled={isPending || removingId !== null}
                        onBlur={({ currentTarget }) => {
                          const copies = currentTarget.valueAsNumber;
                          currentTarget.value = String(item.copies);
                          if (
                            Number.isInteger(copies) &&
                            copies >= 1 &&
                            copies <= 10 &&
                            copies !== item.copies
                          )
                            updateCopies(item.device_id, copies);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                      />
                    </div>
                  }
                />
              );
            })}

          <Button
            ref={triggerRef}
            type="button"
            variant="outline"
            className="h-auto min-h-20 w-full rounded-sm border-dashed"
            disabled={isPending}
            onClick={() => {
              setAddError("");
              setIsPickerOpen(true);
            }}
          >
            <Plus />
            Add item
          </Button>
        </div>
      </div>

      {isPickerOpen && (
        <ModalInventoryPicker
          open={isPickerOpen}
          onOpenChange={(open) => {
            if (!isAdding) setIsPickerOpen(open);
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
          error={addError}
        />
      )}

      <ModalPrintCandidate />

      <ConfirmDialog
        open={isClearConfirmationOpen}
        onOpenChange={setIsClearConfirmationOpen}
        title="Clear print candidates?"
        description="Remove all print candidates, including those outside the current search results."
        confirmLabel="Clear candidates"
        confirmVariant="destructive"
        isLoading={isPending || removingId !== null || total === 0}
        onConfirm={() => {
          setIsClearConfirmationOpen(false);
          clearCandidates();
        }}
      />

      {notice && (
        <Toast variant="success" message={notice} onDismiss={dismissNotice} />
      )}
    </div>
  );
}
