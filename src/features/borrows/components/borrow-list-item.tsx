"use client";

import { Button } from "@/components/ui/button";
import ListItemSmall from "@/components/ui/list-item-small";
import { RoomMapPreview } from "@/features/deployment/components/room-map-preview";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import type { ActiveBorrow, ActiveBorrowDevice } from "../lib/types";

export function BorrowListItem({
  borrow,
  pending,
  onReturn,
  onRetryMaps,
}: {
  borrow: ActiveBorrow;
  pending: boolean;
  onReturn: (device: ActiveBorrowDevice) => void;
  onRetryMaps: () => void;
}) {
  return (
    <li className="overflow-hidden rounded-sm border border-border bg-surface">
      {borrow.mapError ? (
        <div
          className="flex flex-wrap items-center gap-3 border-b border-border p-4"
          role="alert"
        >
          <p className="text-sm text-muted-foreground">{borrow.mapError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={onRetryMaps}
          >
            Retry map
          </Button>
        </div>
      ) : borrow.maps.length ? (
        <div
          className={`grid min-w-0 border-b border-border bg-foreground/5 ${
            borrow.maps.length > 1 ? "gap-3 p-3 lg:grid-cols-2 " : ""
          }`}
        >
          {borrow.maps.map((map) => (
            <div
              key={map.room.id}
              className="flex h-[40vh] w-full flex-col items-center justify-center md:h-[60vh]"
            >
              <RoomMapPreview
                title={`${borrow.source ?? "Unallocated Inventory"} to ${borrow.receiver} — ${map.room.name}`}
                map={{ room: map.room, placements: map.placements }}
                focusCells={map.focusCells}
              />
            </div>
          ))}
        </div>
      ) : (
        <p
          role="status"
          className="border-b border-border px-4 py-3 text-sm text-muted-foreground"
        >
          No deployed bundle locations are available to map.
        </p>
      )}
      <div className="flex flex-col gap-4 bg-foreground/5 p-4">
        <h3 className="font-semibold">
          From {borrow.source ?? "Unallocated Inventory"} to {borrow.receiver}
        </h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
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
      </div>
    </li>
  );
}
