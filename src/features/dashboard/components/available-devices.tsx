"use client";

import { ChevronRight } from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useDashboard } from "@/features/dashboard/context/use-dashboard";
import { cn } from "@/utils/style";

export const AvailableDevices = () => {
  const { counts, isCountsLoading, selectType } = useDashboard();
  const availableCounts = counts
    ?.filter(({ count }) => count > 0)
    .sort((a, b) => a.type.localeCompare(b.type));

  return (
    <section className="flex flex-col gap-2" aria-labelledby="available-devices-title">
      <div>
        <h2 id="available-devices-title" className="text-xl font-semibold text-muted-foreground">
          Available devices
        </h2>
      </div>

      <div
        className={cn(
          "relative grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
          isCountsLoading && "min-h-24",
        )}
      >
        {availableCounts?.map(({ type, count }) => (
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
        {isCountsLoading && (
          <Loading
            label="Loading inventory counts"
            className="pointer-events-none absolute inset-0 bg-background/70"
          />
        )}
      </div>
    </section>
  );
};
