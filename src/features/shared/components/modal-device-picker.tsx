"use client";

import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import ListItemSmall from "@/components/ui/list-item-small";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { DeviceIcon } from "@/features/shared/utils/device-icon";

type PickerDevice = {
  id: string;
  type: string;
  brand: string;
  model: string;
  serial_no: string;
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
      `${device.id} ${device.brand} ${device.model} ${device.serial_no}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add device"
      description="Choose an available device to add."
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
          <div className="space-y-2">
            <Label htmlFor="device-picker-search">Search devices</Label>
            <Input
              id="device-picker-search"
              placeholder="Search by ID, brand, model, or serial"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="device-picker-type">Type</Label>
            <Select
              id="device-picker-type"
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
        </div>
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((device) => (
            <ListItemSmall
              key={device.id}
              title={`${device.brand} ${device.model}`}
              subtitle={[device.id, device.serial_no]}
              icon={<DeviceIcon type={device.type} />}
              annotations={
                <span className="text-xs text-muted-foreground">
                  {enumLabel(device.type)}
                </span>
              }
              onClick={() => onSelect(device)}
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
