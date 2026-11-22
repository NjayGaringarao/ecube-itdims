"use client";

import {
  CheckSquare2,
  Package,
  Plus,
  RobotArm,
  Square,
  User,
} from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useBundles } from "@/features/bundles/context/use-bundles";
import { BundlesExportButton } from "./bundles-export-button";
import { FloatingSelectionBar } from "@/features/shared/components/floating-selection-bar";

export const BundlesList = () => {
  const {
    next,
    loadMore,
    isLoading,
    isLoadingMore,
    error,
    isPending,
    isStickerQueuePending,
    isStickerSelectionMode,
    stickerSelectedBundleIds,
    stickerQueueMessage,
    filtered,
    selectedId,
    query,
    deploymentFilter,
    setDeploymentFilter,
    setQuery,
    selectBundle,
    openCreate,
    clearSearch,
    startStickerBundleSelection,
    toggleStickerBundleSelection,
    selectLoadedBundlesForStickers,
    cancelStickerSelection,
    addSelectedBundlesToStickerQueue,
  } = useBundles();

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-4">
      <div className="flex items-center gap-2">
        <Input
          aria-label="Search bundles"
          placeholder="Search by bundle, user, or device"
          className="flex-1"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button onClick={openCreate} disabled={isPending}>
          <Plus />
          Create bundle
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 -mt-2">
        <Select
          size="xs"
          className="w-auto"
          aria-label="Filter by bundle deployment"
          value={deploymentFilter}
          onChange={(event) =>
            setDeploymentFilter(event.target.value as typeof deploymentFilter)
          }
        >
          <option value="all">All bundles</option>
          <option value="deployed">Deployed</option>
          <option value="undeployed">Undeployed</option>
        </Select>
        <BundlesExportButton
          query={query}
          deploymentFilter={deploymentFilter}
        />
      </div>
      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto pb-24">
        {filtered.map((bundle) => (
          <ListItemSmall
            key={bundle.id}
            title={bundle.name}
            subtitle={[
              bundle.users.map((user) => user.name).join(", ") || "No users",
            ]}
            icon={
              isStickerSelectionMode ? (
                stickerSelectedBundleIds.includes(bundle.id) ? (
                  <CheckSquare2 aria-hidden="true" className="text-background" />
                ) : (
                  <Square aria-hidden="true" className="text-background" />
                )
              ) : (
                <Package className="size-6 text-background" />
              )
            }
            annotations={
              <div className="flex flex-row gap-1">
                <div className="flex flex-row items-center text-xs text-muted-foreground">
                  <User size={12} />
                  {bundle.users.length}
                </div>
                <div className="flex flex-row items-center text-xs text-muted-foreground">
                  <RobotArm size={12} />
                  {bundle.devices.length}
                </div>
              </div>
            }
            isSelected={
              isStickerSelectionMode
                ? stickerSelectedBundleIds.includes(bundle.id)
                : selectedId === bundle.id
            }
            ariaPressed={
              isStickerSelectionMode
                ? stickerSelectedBundleIds.includes(bundle.id)
                : undefined
            }
            indicator={
              isStickerSelectionMode ? (
                <span className="sr-only">Selectable</span>
              ) : undefined
            }
            onClick={() => {
              if (isStickerSelectionMode)
                toggleStickerBundleSelection(bundle.id);
              else selectBundle(bundle);
            }}
            onLongPress={() => startStickerBundleSelection(bundle.id)}
          />
        ))}
        {isLoading && <Loading label="Loading bundles" />}
        {error && (
          <p role="alert" className="p-4 text-sm text-destructive">
            {error}
          </p>
        )}
        {next && !error && (
          <LoadMoreButton
            className="h-14"
            loading={isLoadingMore}
            disabled={isLoading}
            onClick={loadMore}
          />
        )}
        {!isLoading && !isLoadingMore && !error && !filtered.length && (
          <div className="py-12 text-center">
            <p className="font-medium">No bundles found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or deployment filter.
            </p>
            <Button variant="outline" className="mt-3" onClick={clearSearch}>
              Clear filters
            </Button>
          </div>
        )}
      </div>
      {isStickerSelectionMode && (
        <FloatingSelectionBar
          count={stickerSelectedBundleIds.length}
          total={filtered.length}
          isPending={isStickerQueuePending}
          selectionLabel={`${stickerSelectedBundleIds.length} Bundles Selected`}
          selectAllLabel="Select All Loaded Items"
          addLabel="Add to Sticker Printing"
          onSelectAll={selectLoadedBundlesForStickers}
          onCancel={cancelStickerSelection}
          onAdd={addSelectedBundlesToStickerQueue}
          className="absolute bottom-8"
        />
      )}
      <p role="status" className="text-sm text-accent-foreground empty:sr-only">
        {stickerQueueMessage}
      </p>
    </div>
  );
};
