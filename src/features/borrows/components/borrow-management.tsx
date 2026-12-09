"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toast } from "@/components/ui/toast";
import { useBorrows } from "../context/use-borrows";
import type { ActiveBorrowDevice } from "../lib/types";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { BorrowForm } from "./borrow-form";
import { BorrowListItem } from "./borrow-list-item";
import { cn } from "@/utils/style";

export function BorrowManagement() {
  const {
    activeBorrows,
    isPending,
    error,
    notice,
    dismissError,
    dismissNotice,
    reload,
    isUncertain,
    resolve,
  } = useBorrows();

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [returning, setReturning] = useState<{
    device: ActiveBorrowDevice;
    source: string | null;
  } | null>(null);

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
    <div className="min-h-0 flex-1 overflow-y-auto">
      {/** Header */}
      <div
        className={cn(
          "sticky w-full p-4 z-10 top-0",
          "flex items-center justify-between gap-2",
          "bg-background/30 backdrop-blur-sm",
          "border-b border-border",
        )}
      >
        <Input
          aria-label="Search active borrows"
          placeholder="Search bundle or device"
          className="min-w-0 flex-1 max-w-96"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button
          disabled={isPending || (!activeBorrows && !isUncertain)}
          onClick={() => setCreateOpen(true)}
        >
          <Plus />
        </Button>
      </div>

      {/** Content */}
      <div className="w-full flex flex-col gap-6 p-4">
        {!activeBorrows && !visible.length && (
          <div className="h-96 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background/50 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {active.length
                ? "No active borrows match your search."
                : "No active borrows."}
            </p>
          </div>
        )}
        {activeBorrows && (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {visible.map((borrow) => (
              <BorrowListItem
                key={borrow.group_key}
                borrow={borrow}
                pending={isPending}
                onRetryMaps={() => void reload()}
                onReturn={(device) =>
                  setReturning({ device, source: borrow.source })
                }
              />
            ))}
          </ul>
        )}
      </div>

      <BorrowForm open={createOpen} onOpenChange={setCreateOpen} />
      <ConfirmDialog
        open={returning !== null}
        onOpenChange={(open) => {
          if (!open && !isPending) setReturning(null);
        }}
        title="Return Device"
        description={
          returning
            ? `Confirm that ${deviceLabel(returning.device)} has been returned to ${
                returning.source ?? "unallocated inventory"
              }.`
            : undefined
        }
        confirmLabel={isPending ? "Saving…" : "Confirm"}
        onConfirm={async () => {
          if (returning && (await resolve(returning.device)))
            setReturning(null);
        }}
        isLoading={isPending}
      />

      {error ? (
        <Toast
          key={`error-${error}`}
          variant="error"
          message={error}
          onDismiss={dismissError}
        />
      ) : notice ? (
        <Toast
          key={`success-${notice}`}
          variant="success"
          message={notice}
          onDismiss={dismissNotice}
        />
      ) : null}
    </div>
  );
}
