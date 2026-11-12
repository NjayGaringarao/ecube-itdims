"use client";

import { useState, type FormEvent } from "react";
import { MapPin, Monitor, Plus } from "lucide-react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { ManagementContainer } from "@/components/layout/management-container";
import ListItemSmall from "@/components/ui/list-item-small";
import { FilterChipGroup } from "@/components/ui/filter-chip-group";
import FieldView from "@/components/ui/field-view";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const deviceTypes = [
  "Machine",
  "Mouse",
  "Keyboard",
  "Headset",
  "Webcam",
  "Chair",
  "Network Device",
  "Other"
] as const;

const conditionTypes = [
  "New",
  "Good",
  "Fair",
  "Poor",
] as const;

type DeviceType = (typeof deviceTypes)[number];
const deviceStatuses = ["Inventory", "For Disposal", "Disposed"] as const;
type DeviceStatus = (typeof deviceStatuses)[number];

type ConditionType = (typeof conditionTypes)[number];
type Device = {
  id: string;
  type: DeviceType;
  brand: string;
  model: string;
  bundle_id: string | null;
  serial_no: string;
  condition: ConditionType;
  status: DeviceStatus;
};
type DeviceValues = Device;
// UI preview data only; no inventory or assignment operations are sent to a backend.
const initialDevices: Device[] = [
  {
    id: "M-0012",
    type: "Machine",
    brand: "Hailan",
    model: "X6",
    serial_no: "MEWMTCWEJ09",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "K-0002",
    type: "Keyboard",
    brand: "Logitech",
    model: "MX Keys",
    serial_no: "LG-MX-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "M-0023",
    type: "Mouse",
    brand: "Logitech",
    model: "S24R350",
    serial_no: "SM-S24-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "H-0025",
    type: "Headset",
    brand: "Logitech",
    model: "H390",
    serial_no: "LG-H390-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "C-0034",
    type: "Chair",
    brand: "Generic",
    model: "N/A",
    serial_no: "C-7010-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
   {
    id: "ND-0045",
    type: "Network Device",
    brand: "Sophos Firewall",
    model: "N/A",
    serial_no: "C-7010-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  }
];
const deviceTitle = (device: Device) => `${device.brand} ${device.model}`;



export default function DevicesManagement() {
  const [devices, setDevices] = useState(initialDevices);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const selected = devices.find((device) => device.id === selectedId) ?? null;
  const filtered = devices.filter(
    (device) =>
      (type === "all" || device.type === type) &&
      `${device.type} ${device.brand} ${device.model} ${device.serial_no}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  function save(values: DeviceValues) {
    if (mode !== "create" && !selected) return;
    const creating = mode === "create";
    const saved = {
      ...values,
      id: creating ? values.id : selected!.id,
    };
    setDevices((current) =>
      creating
        ? [saved, ...current]
        : current.map((device) => (device.id === saved.id ? saved : device)),
    );
    setSelectedId(saved.id);
    setMode("view");
    if (creating) {
      setQuery("");
      setType("all");
    }
    setNotice(
      creating
        ? "Device created in this preview."
        : "Device updated in this preview.",
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={
          <div className="flex h-full min-h-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Devices</h2>
              <Button
                size="sm"
                onClick={() => {
                  setMode("create");
                  setNotice("");
                }}
              >
                <Plus />
                Create device
              </Button>
            </div>
            <Input
              aria-label="Search devices"
              placeholder="Search by brand, model, or serial number"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <FilterChipGroup
              value={type}
              onChange={setType}
              options={[
                { value: "all", label: "All", count: devices.length },
                ...deviceTypes.map((item) => ({
                  value: item,
                  label: item,
                  count: devices.filter((device) => device.type === item)
                    .length,
                })),
              ]}
            />
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-4">
              {filtered.map((device) => (
                <ListItemSmall
                  key={device.id}
                  title={`${device.id} ${deviceTitle(device)}`}
                  subtitle={[device.serial_no]}
                  icon={<DeviceIcon type={device.type} />}
                  annotations={
                    <div className="flex flex-row items-center gap-1">
                      <MapPin className="size-3 text-muted-foreground" />
                      <span className="text-[10px] text-muted-foreground">
                        {device.status}
                      </span>
                      </div>
                    }
                  isSelected={
                    mode !== null &&
                    mode !== "create" &&
                    selectedId === device.id
                  }
                  onClick={() => {
                    setSelectedId(device.id);
                    setMode("view");
                    setNotice("");
                  }}
                />
              ))}
              {!filtered.length && (
                <div className="py-12 text-center">
                  <p className="font-medium">No devices found</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try another search or device type.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setQuery("");
                      setType("all");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )}
            </div>
            <p role="status" className="text-sm text-accent-foreground">
              {notice}
            </p>
            <p className="text-xs text-muted-foreground">
              Showing {filtered.length} of {devices.length} devices
            </p>
          </div>
        }
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Monitor className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a device</p>
            <p className="mt-1 text-sm">
              View its details and manage its inventory record.
            </p>
          </div>
        }
        panel={{
          open: mode !== null,
          title:
            mode === "create"
              ? "Create device"
              : mode === "edit"
                ? "Edit device"
                : selected
                  ? deviceTitle(selected)
                  : "Device details",
          description:
            mode === "create"
              ? "Add a device to the inventory preview."
              : undefined,
          onOpenChange: (open) => {
            if (!open) setMode(null);
          },
          content:
            mode === "view" && selected ? (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                  <FieldView label="Device ID" value={selected.id} />
                  <FieldView label="Type" value={selected.type} />
                  <FieldView label="Brand" value={selected.brand} />
                  <FieldView label="Model" value={selected.model} />
                <FieldView label="Serial number" value={selected.serial_no} />
                  <FieldView label="Condition" value={selected.condition} />
                  <FieldView label="Status" value={selected.status} />
                </div>
                <div className="flex flex-wrap gap-2 self-end">
                  <Button variant="outline" onClick={() => setMode("edit")}>
                    Edit device
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setDeleting(true)}
                  >
                    Delete device
                  </Button>
                </div>
              </div>
            ) : mode === "create" || (mode === "edit" && selected) ? (
              <DeviceForm
                key={mode === "create" ? "create" : selected!.id}
                device={mode === "create" ? null : selected}
                devices={devices}
                onSave={save}
                onCancel={() => setMode(mode === "edit" ? "view" : null)}
              />
            ) : null,
        }}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete device?"
        description={
          selected
            ? `Remove ${deviceTitle(selected)} (${selected.serial_no}) from this preview?`
            : undefined
        }
        confirmLabel="Delete device"
        confirmVariant="destructive"
        onConfirm={() => {
          if (!selected) return;
          setDevices((current) =>
            current.filter((device) => device.id !== selected.id),
          );
          setDeleting(false);
          setSelectedId(null);
          setMode(null);
          setNotice("Device deleted from this preview.");
        }}
      />
    </div>
  );
}

function DeviceForm({
  device,
  devices,
  onSave,
  onCancel,
}: {
  device: Device | null;
  devices: Device[];
  onSave: (values: DeviceValues) => void;
  onCancel: () => void;
}) {
  const [id, setId] = useState(() => device?.id ?? crypto.randomUUID());
  const [type, setType] = useState<DeviceType>(device?.type ?? "Machine");
  const [brand, setBrand] = useState(device?.brand ?? "");
  const [model, setModel] = useState(device?.model ?? "");
  const [serial, setSerial] = useState(device?.serial_no ?? "");
  const [condition, setCondition] = useState<ConditionType>(device?.condition ?? "Good");
  const [status, setStatus] = useState<DeviceStatus>(device?.status ?? "Inventory");
  const [error, setError] = useState("");
  const dirty =
    !device ||
    type !== device.type ||
    brand.trim() !== device.brand ||
    model.trim() !== device.model ||
    serial.trim() !== device.serial_no ||
    condition !== device.condition ||
    status !== device.status;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id.trim()) return setError("Enter a device ID.");
    if (!device && devices.some((item) => item.id.toLowerCase() === id.trim().toLowerCase()))
      return setError("This device ID is already taken.");
    if (!deviceStatuses.includes(status)) return setError("Select a valid device status.");
    if (!conditionTypes.includes(condition))
      return setError("Select a valid device condition.");
    if (!brand.trim() || !model.trim() || !serial.trim())
      return setError("Enter a brand, model, and serial number.");
    if (!deviceTypes.includes(type))
      return setError("Select a valid device type.");
    if (
      devices.some(
        (item) =>
          item.id !== device?.id &&
          item.serial_no.toLowerCase() === serial.trim().toLowerCase(),
      )
    )
      return setError(
        "This serial number is already registered to another device.",
      );
    onSave({
      id: id.trim(),
      type,
      brand: brand.trim(),
      model: model.trim(),
      serial_no: serial.trim(),
      bundle_id: device?.bundle_id ?? null,
      condition,
      status,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">

      <div className="space-y-2"><Label htmlFor="device-id">Device ID</Label><Input id="device-id" value={id} onChange={(event) => setId(event.target.value)} disabled={!!device} required maxLength={120} /></div>
      <div className="space-y-2">
        <Label htmlFor="device-type">Type</Label>
        <Select
          id="device-type"
          value={type}
          onChange={(event) => setType(event.target.value as DeviceType)}
        >
          {deviceTypes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="device-brand">Brand</Label>
        <Input
          id="device-brand"
          required
          maxLength={100}
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
          placeholder="e.g. Dell"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="device-model">Model</Label>
        <Input
          id="device-model"
          required
          maxLength={120}
          value={model}
          onChange={(event) => setModel(event.target.value)}
          placeholder="e.g. OptiPlex 7010"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="device-serial">Serial number</Label>
        <Input
          id="device-serial"
          required
          maxLength={120}
          autoComplete="off"
          spellCheck={false}
          value={serial}
          onChange={(event) => setSerial(event.target.value)}
          placeholder="Manufacturer serial number"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="device-condition">Condition</Label>
        <Select
          id="device-condition"
          required
          value={condition}
          onChange={(event) => setCondition(event.target.value as ConditionType)}
        >
          {conditionTypes.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="device-status">Status</Label>
        <Select
          id="device-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as DeviceStatus)}
        >
          {deviceStatuses.map((item) => <option key={item} value={item}>{item}</option>)}

        </Select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!dirty}>
          {device ? "Save changes" : "Create device"}
        </Button>
      </div>
    </form>
  );
}





