"use client";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { CheckSquare2, MapPin, Plus, Square } from "lucide-react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import ListItemSmall from "@/components/ui/list-item-small";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Input } from "@/components/ui/input";
import { deviceTypes } from "@/features/devices/lib/types";
import { deviceStatuses } from "@/features/devices/constant/devices";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDevices } from "@/features/devices/context/use-devices";
import { DevicesExportButton } from "./devices-export-button";
import { FloatingSelectionBar } from "@/features/shared/components/floating-selection-bar";
export const DevicesList = () => {
  const {
    isLoading,
    isLoadingMore,
    error,
    isPending,
    isStickerQueuePending,
    isStickerSelectionMode,
    stickerSelectedIds,
    stickerQueueMessage,
    isMoreAvailable,
    reload,
    loadMore,
    filtered,
    query,
    type,
    statusFilter,
    availabilityFilter,
    setStatusFilter,
    setAvailabilityFilter,
    selectedId,
    notice,
    mode,
    setQuery,
    setType,
    selectDevice,
    openCreate,
    clearFilters,
    startStickerSelection,
    toggleStickerSelection,
    selectLoadedForStickers,
    cancelStickerSelection,
    addStickerSelectionToQueue,
  } = useDevices();
  return (
    <div className="relative flex h-full min-h-0 flex-col gap-4">
      <div className="flex items-center gap-2">
        <Input
          aria-label="Search devices"
          placeholder="Search by ID, type, brand, model, or serial number"
          className="flex-1"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button disabled={isPending} onClick={openCreate}>
          <Plus />
          Create device
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 -mt-2">
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by device type"
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="all">All types</option>
          {deviceTypes.map((item) => (
            <option key={item} value={item}>
              {enumLabel(item)}
            </option>
          ))}
        </Select>
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by device status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>
          {deviceStatuses.map((status) => (
            <option key={status} value={status}>
              {enumLabel(status)}
            </option>
          ))}
        </Select>
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by device availability"
          value={availabilityFilter}
          onChange={(event) =>
            setAvailabilityFilter(
              event.target.value as typeof availabilityFilter,
            )
          }
        >
          <option value="all">All availability</option>
          <option value="available">Available</option>
          <option value="in-use">On Use</option>
        </Select>
        <DevicesExportButton
          query={query}
          type={type}
          status={statusFilter}
          availability={availabilityFilter}
        />
      </div>
      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto pb-24">
        {filtered.map((device) => (
          <ListItemSmall
            key={device.id}
            title={deviceLabel(device)}
            subtitle={[device.serial_no, device.bundle?.name]
              .filter(Boolean)
              .join(" | ")}
            icon={
              isStickerSelectionMode ? (
                stickerSelectedIds.includes(device.id) ? (
                  <CheckSquare2 aria-hidden="true" className="text-background" />
                ) : (
                  <Square aria-hidden="true" className="text-background" />
                )
              ) : (
                <DeviceIcon type={device.type} />
              )
            }
            annotations={
              <div className="flex flex-row items-center gap-1">
                <MapPin className="size-3 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">
                  {enumLabel(device.status)}
                </span>
              </div>
            }
            isSelected={
              isStickerSelectionMode
                ? stickerSelectedIds.includes(device.id)
                : selectedId === device.id
            }
            ariaPressed={
              isStickerSelectionMode
                ? stickerSelectedIds.includes(device.id)
                : undefined
            }
            indicator={
              isStickerSelectionMode ? (
                <span className="sr-only">Selectable</span>
              ) : undefined
            }
            onClick={() => {
              if (isStickerSelectionMode) toggleStickerSelection(device.id);
              else selectDevice(device);
            }}
            onLongPress={() => startStickerSelection(device.id)}
          />
        ))}
        {isLoading && <Loading label="Loading devices" />}
        {error && (
          <div role="alert" className="p-4 text-sm text-destructive">
            {error}{" "}
            <Button variant="outline" onClick={reload}>
              Retry
            </Button>
          </div>
        )}
        {isMoreAvailable && (
          <LoadMoreButton
            className="h-14"
            loading={isLoadingMore}
            disabled={isLoading}
            onClick={loadMore}
          />
        )}
        {!isLoading && !isLoadingMore && !error && !filtered.length && (
          <div className="py-12 text-center">
            <p className="font-medium">No devices found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or filter.
            </p>
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => {
                clearFilters();
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>
      {isStickerSelectionMode && (
        <FloatingSelectionBar
          count={stickerSelectedIds.length}
          total={filtered.length}
          isPending={isStickerQueuePending}
          selectionLabel={`${stickerSelectedIds.length} Devices Selected`}
          selectAllLabel="Select All Loaded Items"
          addLabel="Add to Sticker Printing"
          onSelectAll={selectLoadedForStickers}
          onCancel={cancelStickerSelection}
          onAdd={addStickerSelectionToQueue}
          className="absolute bottom-8"
        />
      )}
      <p role="status" className="text-sm text-accent-foreground empty:sr-only">
        {stickerQueueMessage || (mode === null ? notice : "")}
      </p>
    </div>
  );
};
