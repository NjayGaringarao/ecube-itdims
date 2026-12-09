"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { deviceRemarksMaxLength } from "@/features/devices/constant/devices";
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

export const DeviceForm = () => {
  const {
    isPending,
    saveError,
    isRecoveryRequired,
    fields,
    selected,
    mode,
    draft,
    updateDraft,
    save: onSave,
    openEdit,
  } = useDevices();

  const device = mode === "create" ? null : selected;

  const {
    id,
    type,
    brand,
    model,
    serial_no: serial,
    remarks,
    condition,
    status,
    error,
  } = draft;

  const setError = (error: string) => updateDraft({ error });

  const dirty =
    !device ||
    type !== device.type ||
    (brand.trim() || null) !== device.brand ||
    (model.trim() || null) !== device.model ||
    (serial.trim() || null) !== device.serial_no ||
    (remarks.trim() || null) !== device.remarks ||
    condition !== device.condition ||
    status !== device.status;

  const submit = () => {
    if (!id.trim()) return setError("Enter a device ID.");
    if (!deviceStatuses.includes(status))
      return setError("Select a valid device status.");
    if (!conditionTypes.includes(condition))
      return setError("Select a valid device condition.");
    if (!deviceTypes.includes(type))
      return setError("Select a valid device type.");
    if (remarks.length > deviceRemarksMaxLength)
      return setError(
        `Enter remarks of at most ${deviceRemarksMaxLength} characters, or leave it blank.`,
      );
    onSave({
      id: id.trim(),
      type,
      brand: brand.trim() || null,
      model: model.trim() || null,
      serial_no: serial.trim() || null,
      remarks: remarks.trim() || null,
      bundle_id: device?.bundle_id ?? null,
      condition,
      status,
    });
  };
  return (
    <form action={submit} className="space-y-5">
      <fieldset
        disabled={isPending}
        className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3"
      >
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
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            value={serial}
            onChange={(event) => updateDraft({ serial_no: event.target.value })}
            placeholder="Manufacturer serial number"
          />
        </div>
        <div className="col-span-full space-y-2">
          <Label htmlFor="device-remarks">Remarks</Label>
          <Textarea
            id="device-remarks"
            maxLength={deviceRemarksMaxLength}
            rows={4}
            value={remarks}
            onChange={(event) =>
              updateDraft({ remarks: event.target.value })
            }
            placeholder="Additional device notes"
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
            disabled={!!device?.currentBorrow}
            aria-describedby={device?.currentBorrow ? "device-borrow-status-hint" : undefined}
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
          {device?.currentBorrow && (
            <p id="device-borrow-status-hint" className="text-xs text-muted-foreground">
              Return this device before changing its status.
            </p>
          )}
        </div>
        {Object.entries(fields).map(([field, message]) => (
          <p key={field} role="alert" className="col-span-full text-sm text-destructive">
            {field === "serial_no"
              ? "Serial number"
              : field === "remarks"
                ? "Remarks"
                : field}
            : {message}
          </p>
        ))}
        {(error || saveError) && (
          <p role="alert" className="col-span-full text-sm text-destructive">
            {error || saveError}
          </p>
        )}
      </fieldset>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        {mode === "edit" && dirty && (
          <Button type="button" variant="outline" onClick={openEdit}>
            Reset
          </Button>
        )}
        {dirty && !isPending && (
          <Button type="submit" disabled={isRecoveryRequired}>
            {mode === "create" ? "Save Device" : "Save Changes"}
          </Button>
        )}
      </div>
    </form>
  );
};
