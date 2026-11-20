"use client";

import { Button } from "@/components/ui/button";
import ListItemSmall from "@/components/ui/list-item-small";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import type { ActiveBorrow, ActiveBorrowDevice } from "../lib/types";

export function BorrowListItem({ borrow, pending, onReturn }: {
  borrow: ActiveBorrow;
  pending: boolean;
  onReturn: (device: ActiveBorrowDevice) => void;
}) {
  return (
    <li className="space-y-3 rounded-sm border border-border bg-surface p-4">
      <div className="space-y-1">
        <h3 className="font-semibold">From {borrow.source ?? "unallocated inventory"}</h3>
        <p className="text-sm text-muted-foreground">To {borrow.receiver}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {borrow.devices.map((device) => (
          <ListItemSmall
            key={device.borrow_device_id}
            title={deviceLabel(device)}
            subtitle={[device.serial_no ?? "Not specified"]}
            icon={<DeviceIcon type={device.type} />}
            annotations={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mr-2"
                disabled={pending}
                aria-label={`Return ${deviceLabel(device)}`}
                onClick={() => onReturn(device)}
              >
                Return
              </Button>
            }
          />
        ))}
      </div>
    </li>
  );
}
