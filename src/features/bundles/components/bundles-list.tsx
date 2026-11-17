"use client";

import { Package, Plus, RobotArm, User } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useBundles } from "@/features/bundles/context/use-bundles";

export const BundlesList = () => {
  const {
    bundles,
    next,
    loadMore,
    loading,
    error,
    pending,
    reload,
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
        <Button
          size="sm"
          onClick={openCreate}
          disabled={pending || loading || !!error}
        >
          <Plus />
          Create bundle
        </Button>
      </div>
      <Input
        aria-label="Search bundles"
        placeholder="Search by bundle, user, or device"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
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
          <option value="deployed">Deployed </option>
          <option value="undeployed">Undeployed</option>
        </Select>
      </div>
      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto pb-4">
        {loading && <p role="status">Loading bundles...</p>}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <Button variant="outline" onClick={() => void reload()}>
              Refresh
            </Button>
          </div>
        )}
        {!loading && !error && (
          <Button variant="ghost" size="sm" onClick={() => void reload()}>
            Refresh
          </Button>
        )}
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
        {next && (
          <Button variant="outline" disabled={loading} onClick={loadMore}>
            Load more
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
      <p role="status" className="text-sm text-accent-foreground">
        {notice}
      </p>
      <p className="text-xs text-muted-foreground">
        Showing {filtered.length} of {bundles.length} bundles
      </p>
    </div>
  );
};
