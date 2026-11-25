"use client";

import { Package, Plus, RobotArm, User } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useBundles } from "@/features/bundles/context/use-bundles";
import { BundlesExportButton } from "./bundles-export-button";

export const BundlesList = () => {
  const {
    next,
    loadMore,
    isLoading,
    isLoadingMore,
    error,
    isPending,
    filtered,
    selectedId,
    query,
    deploymentFilter,
    setDeploymentFilter,
    setQuery,
    selectBundle,
    openCreate,
    clearSearch,
  } = useBundles();

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <div className="p-4 w-full">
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
        <div className="flex flex-wrap items-center gap-2 mt-1">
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
      </div>
      <div className="min-h-0 sm:grid grid-cols-2 lg:grid-cols-1 gap-0.5 overflow-y-auto p-4">
        {filtered.map((bundle) => (
          <ListItemSmall
            key={bundle.id}
            title={bundle.name}
            subtitle={[
              bundle.users.map((user) => user.name).join(", ") || "No users",
            ]}
            icon={<Package className="size-6 text-background" />}
            annotations={
              <div className="flex sm:flex-row lg:flex-col gap-1 h-full">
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
            isSelected={selectedId === bundle.id}
            onClick={() => selectBundle(bundle)}
          />
        ))}
        {isLoading && <Loading label="Loading bundles" />}
        {error && (
          <p role="alert" className="p-4 text-sm text-destructive">
            {error}
          </p>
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
        {next && !error && (
          <LoadMoreButton
            className="h-14 col-span-full mt-2"
            loading={isLoadingMore}
            disabled={isLoading}
            onClick={loadMore}
          />
        )}
      </div>
    </div>
  );
};
