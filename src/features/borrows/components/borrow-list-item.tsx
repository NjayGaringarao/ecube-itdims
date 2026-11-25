"use client";

import { Button } from "@/components/ui/button";
import ListItemSmall from "@/components/ui/list-item-small";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import type { ActiveBorrow, ActiveBorrowDevice } from "../lib/types";

export function BorrowListItem({
  borrow,
  pending,
  onReturn,
}: {
  borrow: ActiveBorrow;
  pending: boolean;
  onReturn: (device: ActiveBorrowDevice) => void;
}) {
  return (
    <li className="space-y-3 rounded-sm border border-border bg-surface p-4">
      <h3 className="font-semibold">
        From {borrow.source ?? "Unallocated Inventory"} to {borrow.receiver}
      </h3>{" "}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {borrow.devices.map((device) => (
          <ListItemSmall
            key={device.borrow_device_id}
            title={deviceLabel(device)}
            subtitle={[]}
            icon={<DeviceIcon type={device.type} />}
            annotations={
              <div className="flex flex-col justify-center h-full">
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
              </div>
            }
          />
        ))}
      </div>
    </li>
  );
}
