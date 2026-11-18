"use client";

import { Package, Plus, RefreshCcw, RobotArm, User } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useBundles } from "@/features/bundles/context/use-bundles";

export const BundlesList = () => {
  const {
    next,
    loadMore,
    loading,
    error,
    pending,
    mode,
    filtered,
    selectedId,
    query,
    deploymentFilter,
    setDeploymentFilter,
    notice,
    setQuery,
    selectBundle,
    openCreate,
    clearSearch,
  } = useBundles();

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Bundles</h2>
        <Button size="sm" onClick={openCreate} disabled={pending}>
          <Plus />
          Create bundle
        </Button>
      </div>

      <Input
        aria-label="Search bundles"
        placeholder="Search by bundle, user, or device"
        maxLength={120}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 -mt-2">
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
        <p className="text-xs text-muted-foreground">
          Showing {filtered.length} bundle/s
        </p>
      </div>
      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto">
        {filtered.map((bundle) => (
          <ListItemSmall
            key={bundle.id}
            title={bundle.name}
            subtitle={[
              bundle.users.map((user) => user.name).join(", ") || "No users",
            ]}
            icon={<Package className="size-6 text-background" />}
            isSelected={selectedId === bundle.id}
            onClick={() => selectBundle(bundle)}
            annotations={
              <div className="flex flex-row gap-1">
                <div className="flex flex-row items-center text-muted-foreground text-xs">
                  <User size={12} />
                  {bundle.users.length}
                </div>
                <div className="flex flex-row items-center text-muted-foreground text-xs">
                  <RobotArm size={12} />
                  {bundle.devices.length}
                </div>
              </div>
            }
          />
        ))}
        {loading && (
          <p role="status" className="p-4 text-sm">
            Loading bundles...
          </p>
        )}
        {error && (
          <p role="alert" className="p-4 text-sm text-destructive">
            {error}
          </p>
        )}
        {next && !error && (
          <Button
            variant="outline"
            disabled={loading}
            onClick={loadMore}
            className="h-16"
          >
            <RefreshCcw /> Load more
          </Button>
        )}
        {!loading && !error && !filtered.length && (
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
    </div>
  );
};
