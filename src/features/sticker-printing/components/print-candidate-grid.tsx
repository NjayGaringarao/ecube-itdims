"use client";

import { X } from "lucide-react";
import ListItem from "@/components/ui/list-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { stickerLabelWarnings } from "../lib/sticker-label-validation";
import { PrintCandidateAddItem } from "./print-candidate-add-item";

export function PrintCandidateGrid() {
  const {
    items,
    isLoading,
    isLoadingMore,
    isPending,
    next,
    query,
    total,
    removingId,
    error,
    select,
    remove,
    updateCopies,
    loadMore,
    reload,
    setQuery,
  } = useStickerPrinting();
  const isSearching = query.trim().length > 0;

  return (
    <>
      {isLoading && <Loading label="Loading print candidates" className="min-h-40" />}
      <div className="grid grid-cols-1 gap-3 px-4 pb-4 md:grid-cols-2 xl:grid-cols-3">
        {!isLoading && items.map((item) => {
          const warnings = stickerLabelWarnings(item);
          const statusWarning = item.device_status === "INVENTORY"
            ? ""
            : ` · ${enumLabel(item.device_status)}`;
          return <ListItem
            key={item.device_id}
            title={`${item.device_id}`}
            subtitle={[
              `${item.bundle_name}${statusWarning}${warnings.length ? " · Review text fit" : ""}`,
            ]}
            icon={<DeviceIcon type={item.device_type} />}
            onClick={() => select(item)}
            annotations={
              <div className="flex flex-col items-end gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${item.device_id} from print candidates`}
                  title="Remove from print candidates"
                  disabled={isPending || removingId === item.device_id}
                  onClick={() => remove(item.device_id)}
                >
                  <X />
                </Button>
                <Input
                  key={item.copies}
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  defaultValue={item.copies}
                  aria-label={`Sticker copies for ${item.device_id}`}
                  className="h-7 w-16 px-2 text-xs"
                  disabled={isPending || removingId !== null}
                  onBlur={({ currentTarget }) => {
                    const copies = currentTarget.valueAsNumber;
                    currentTarget.value = String(item.copies);
                    if (Number.isInteger(copies) && copies >= 1 && copies <= 10 && copies !== item.copies)
                      updateCopies(item.device_id, copies);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                />
              </div>
            }
          />;
        })}
        <PrintCandidateAddItem />
      </div>
      {error && (
        <div role="alert" className="mx-4 rounded-sm border border-destructive/40 p-4 text-sm text-destructive">
          {error} <Button variant="outline" onClick={reload}>Retry</Button>
        </div>
      )}
      {!isLoading && !error && total > 0 && items.length === 0 && isSearching && (
        <div className="py-12 text-center">
          <p className="font-medium">
            No print candidates match your search
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try another search.
          </p>
          <Button variant="outline" className="mt-3" onClick={() => setQuery("")}>
            Clear search
          </Button>
        </div>
      )}
      {!isLoading && next !== null && !error && (
        <LoadMoreButton
          className="mx-auto mb-4 w-1/2"
          loading={isLoadingMore}
          onClick={loadMore}
        />
      )}
    </>
  );
}
