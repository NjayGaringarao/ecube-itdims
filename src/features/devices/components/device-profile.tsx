"use client";

import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDevices } from "@/features/devices/context/use-devices";

export function DeviceProfile() {
  const { selected: device, openEdit, requestDelete } = useDevices();
  if (!device) return null;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="Device ID" value={device.id} />
        <FieldView label="Type" value={enumLabel(device.type)} />
        <FieldView label="Brand" value={device.brand} />
        <FieldView label="Model" value={device.model} />
        <FieldView label="Serial number" value={device.serial_no} />
        <FieldView label="Condition" value={enumLabel(device.condition)} />
        <FieldView label="Status" value={enumLabel(device.status)} />
      </div>
      <div className="flex flex-wrap gap-2 self-end">
        <Button variant="outline" onClick={openEdit}>
          Edit device
        </Button>
        <Button variant="destructive" onClick={requestDelete}>
          Delete device
        </Button>
      </div>
    </div>
  );
}
