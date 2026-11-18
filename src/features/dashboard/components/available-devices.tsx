"use client";

import { ChevronRight, LoaderCircle } from "lucide-react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDashboard } from "@/features/dashboard/context/use-dashboard";

export const AvailableDevices = () => {
  const { counts, countsLoading, selectType } = useDashboard();
  return (
    <section className="space-y-4" aria-labelledby="available-devices-title">
      <div>
        <h2 id="available-devices-title" className="text-lg font-semibold">
          Available devices
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Inventory devices that are not assigned to a bundle.
        </p>
      </div>
      {countsLoading && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          Loading inventory counts...
        </p>
      )}
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {counts?.map(({ type, count }) => (
          <button
            key={type}
            type="button"
            aria-label={`${enumLabel(type)}: ${count} available devices`}
            aria-haspopup="dialog"
            onClick={() => selectType(type)}
            className="flex items-center gap-4 rounded-sm border border-border bg-surface p-4 text-left shadow-sm transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-secondary">
              <DeviceIcon type={type} className="text-accent-foreground" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-muted-foreground text-sm">
                {enumLabel(type)}
              </span>
              <span className="mt-1 block text-3xl font-semibold tabular-nums">
                {count}
              </span>
            </div>
            <ChevronRight
              size={16}
              className="hidden md:block shrink-0 text-muted-foreground"
            />
          </button>
        ))}
      </div>
    </section>
  );
};
