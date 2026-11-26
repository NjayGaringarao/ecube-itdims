"use client";
import { useState } from "react";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { Download, Ellipsis, MapPin, Plus } from "lucide-react";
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
import { cn } from "@/utils/style";
import { Popover } from "radix-ui";
import { Toast } from "@/components/ui/toast";
import { downloadResponse } from "@/features/shared/utils/download-response";
export const DevicesList = () => {
  const [exportPending, setExportPending] = useState(false);
  const [exportError, setExportError] = useState("");
  const {
    isLoading,
    isLoadingMore,
    error,
    isPending,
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
  } = useDevices();

  const exportDevices = async () => {
    if (exportPending) return;
    setExportPending(true);
    setExportError("");
    try {
      const response = await fetch("/api/devices/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          type,
          status: statusFilter,
          availability: availabilityFilter,
        }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setExportError(failure?.error ?? "Unable to export devices.");
        return;
      }

      await downloadResponse(response, "devices.csv");
    } catch {
      setExportError("Unable to export devices. Please retry.");
    } finally {
      setExportPending(false);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col border-r border-foreground/10">
      {/** Header */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 z-10 p-4",
          "flex flex-col gap-2",
          "border-b border-foreground/10 bg-background/30 backdrop-blur-sm",
        )}
      >
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search devices"
            placeholder="Search by ID, type, brand, model, or serial number"
            className="min-w-0 flex-1"
            maxLength={120}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          <Button
            className="shrink-0"
            disabled={isPending}
            onClick={openCreate}
            title="Create device"
          >
            <Plus />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-busy={exportPending}
            title="Export devices into csv"
            disabled={exportPending}
            onClick={() => void exportDevices()}
          >
            <Download
              aria-hidden
              className={exportPending ? "motion-safe:bounce" : undefined}
            />
          </Button>
          {exportError && (
            <Toast
              variant="error"
              message={exportError}
              onDismiss={() => setExportError("")}
            />
          )}
        </div>
        <div className="grid grid-cols-3 md:grid-cols-4 items-center gap-2">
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
        </div>
      </div>

      {/** List */}
      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto px-4 pt-30 pb-4",
          "grid grid-cols-1 content-start gap-0.5 sm:grid-cols-2 lg:grid-cols-1",
        )}
      >
        {filtered.map((device) => (
          <ListItemSmall
            key={device.id}
            title={deviceLabel(device)}
            subtitle={[device.serial_no, device.bundle?.name]
              .filter(Boolean)
              .join(" | ")}
            icon={<DeviceIcon type={device.type} />}
            annotations={
              <div className="flex flex-row items-center gap-1">
                <MapPin className="size-3 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">
                  {enumLabel(device.status)}
                </span>
              </div>
            }
            isSelected={selectedId === device.id}
            onClick={() => selectDevice(device)}
          />
        ))}
        {isLoading && (
          <Loading label="Loading devices" className="col-span-full" />
        )}
        {error && (
          <div
            role="alert"
            className="col-span-full p-4 text-sm text-destructive"
          >
            {error}{" "}
            <Button variant="outline" onClick={reload}>
              Retry
            </Button>
          </div>
        )}
        {isMoreAvailable && !error && (
          <LoadMoreButton
            className="col-span-full mt-2 h-14"
            loading={isLoadingMore}
            disabled={isLoading}
            onClick={loadMore}
          />
        )}
        {!isLoading && !isLoadingMore && !error && !filtered.length && (
          <div className="col-span-full py-12 text-center">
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
      <p role="status" className="text-sm text-accent-foreground empty:sr-only">
        {mode === null ? notice : ""}
      </p>
    </div>
  );
};
