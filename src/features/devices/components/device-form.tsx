"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  deviceTypes,
  conditionTypes,
  deviceStatuses,
  type DeviceType,
  type ConditionType,
  type DeviceStatus,
} from "@/features/devices/lib/types";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDevices } from "@/features/devices/context/use-devices";

export function DeviceForm() {
  const {
    devices,
    selected,
    mode,
    draft,
    updateDraft,
    save: onSave,
    cancelForm: onCancel,
  } = useDevices();
  const device = mode === "create" ? null : selected;
  const {
    id,
    type,
    brand,
    model,
    serial_no: serial,
    condition,
    status,
    error,
  } = draft;
  const setError = (error: string) => updateDraft({ error });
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
    if (
      !device &&
      devices.some((item) => item.id.toLowerCase() === id.trim().toLowerCase())
    )
      return setError("This device ID is already taken.");
    if (!deviceStatuses.includes(status))
      return setError("Select a valid device status.");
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
        <div className="space-y-2">
          <Label htmlFor="device-id">Device ID</Label>
          <Input
            id="device-id"
            value={id}
            onChange={(event) => updateDraft({ id: event.target.value })}
            disabled={!!device}
            required
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="device-type">Type</Label>
          <Select
            id="device-type"
            value={type}
            onChange={(event) =>
              updateDraft({ type: event.target.value as DeviceType })
            }
          >
            {deviceTypes.map((item) => (
              <option key={item} value={item}>
                {enumLabel(item)}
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
            onChange={(event) => updateDraft({ brand: event.target.value })}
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
            onChange={(event) => updateDraft({ model: event.target.value })}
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
            onChange={(event) => updateDraft({ serial_no: event.target.value })}
            placeholder="Manufacturer serial number"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="device-condition">Condition</Label>
          <Select
            id="device-condition"
            required
            value={condition}
            onChange={(event) =>
              updateDraft({ condition: event.target.value as ConditionType })
            }
          >
            {conditionTypes.map((item) => (
              <option key={item} value={item}>
                {enumLabel(item)}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="device-status">Status</Label>
          <Select
            id="device-status"
            value={status}
            onChange={(event) =>
              updateDraft({ status: event.target.value as DeviceStatus })
            }
          >
            {deviceStatuses.map((item) => (
              <option key={item} value={item}>
                {enumLabel(item)}
              </option>
            ))}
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
