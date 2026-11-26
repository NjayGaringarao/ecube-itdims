"use client";

import { useState } from "react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { useBorrows } from "../context/use-borrows";
import { deviceLabel } from "@/features/shared/utils/device-label";
import type { ActiveBorrowDevice } from "../lib/types";
import { BorrowListItem } from "./borrow-list-item";

export function ActiveBorrows({ query }: { query: string }) {
  const { activeBorrows, isPending, reload, resolve } = useBorrows();
  const [returning, setReturning] = useState<{
    device: ActiveBorrowDevice;
    source: string | null;
  } | null>(null);

  if (!activeBorrows && !returning) return null;
  const active = activeBorrows ?? [];
  const search = query.trim().toLowerCase();
  const visible = active.filter((borrow) =>
    [
      borrow.source ?? "unallocated inventory",
      borrow.receiver,
      ...borrow.devices.flatMap((device) => [
        deviceLabel(device),
        device.serial_no ?? "",
      ]),
    ].some((value) => value.toLowerCase().includes(search)),
  );

  return (
    <section aria-labelledby="active-borrows-heading" className="space-y-3">
      {activeBorrows && !visible.length && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background/50 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {active.length
              ? "No active borrows match your search."
              : "No active borrows."}
          </p>
        </div>
      )}
      <ul className="flex flex-col gap-3">
        {visible.map((borrow) => (
          <BorrowListItem
            key={borrow.id}
            borrow={borrow}
            pending={isPending}
            onRetryMaps={() => void reload()}
            onReturn={(device) =>
              setReturning({ device, source: borrow.source })
            }
          />
        ))}
      </ul>

      <AppDialog
        open={returning !== null}
        onOpenChange={(open) => {
          if (!open && !isPending) setReturning(null);
        }}
        title="Return Device"
        contentClassName="space-y-4 p-4"
      >
        {returning && (
          <p className="text-sm">
            Confirm that {deviceLabel(returning.device)} has been returned to{" "}
            {returning.source ?? "unallocated inventory"}.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() => setReturning(null)}
          >
            Cancel
          </Button>
          <Button
            disabled={isPending}
            onClick={async () => {
              if (returning && (await resolve(returning.device)))
                setReturning(null);
            }}
          >
            {isPending ? "Saving…" : "Confirm"}
          </Button>
        </div>
      </AppDialog>
    </section>
  );
}
