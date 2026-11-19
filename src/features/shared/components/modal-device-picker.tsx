"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import ListItemSmall from "@/components/ui/list-item-small";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { DeviceIcon } from "@/features/shared/utils/device-icon";

type PickerDevice = {
  id: string;
  type: string;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
};
type Props<T> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  devices: T[];
  query: string;
  onQueryChange: (query: string) => void;
  types: string[];
  typeFilter: string;
  onTypeChange: (type: string) => void;
  onSelect: (device: T) => void;
};

export function ModalDevicePicker<T extends PickerDevice>({
  open,
  onOpenChange,
  devices,
  query,
  onQueryChange,
  types,
  typeFilter,
  onTypeChange,
  onSelect,
}: Props<T>) {
  const filtered = devices.filter(
    (device) =>
      (typeFilter === "all" || device.type === typeFilter) &&
      [device.id, device.brand, device.model, device.serial_no]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add device"
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <Input
          id="device-picker-search"
          aria-label="Search devices"
          placeholder="Search by ID, brand, model, or serial"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2 -mt-2">
          <Select
            id="device-picker-type"
            aria-label="Filter by device type"
            size="xs"
            className="w-auto"
            value={typeFilter}
            onChange={(event) => onTypeChange(event.target.value)}
          >
            <option value="all">All types</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {enumLabel(type)}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-0.5">
          {filtered.map((device) => (
            <ListItemSmall
              key={device.id}
              title={deviceLabel(device)}
              subtitle={[device.serial_no ?? "Not specified"]}
              icon={<DeviceIcon type={device.type} />}
              annotations={
                <span className="text-xs text-muted-foreground">
                  {enumLabel(device.type)}
                </span>
              }
              onClick={() => onSelect(device)}
              listType="modal"
            />
          ))}
        </div>
        {!filtered.length && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No available devices match your search and type.
          </p>
        )}
      </div>
    </AppDialog>
  );
}
