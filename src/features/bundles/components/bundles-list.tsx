"use client";

import { useState } from "react";
import { Download, Package, Plus, RobotArm, User } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Toast } from "@/components/ui/toast";
import { useBundles } from "@/features/bundles/context/use-bundles";
import { cn } from "@/utils/style";
import { downloadResponse } from "@/features/shared/utils/download-response";

export const BundlesList = () => {
  const [exportPending, setExportPending] = useState(false);
  const [exportError, setExportError] = useState("");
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

  const exportBundles = async () => {
    if (exportPending) return;
    setExportPending(true);
    setExportError("");
    try {
      const response = await fetch("/api/bundles/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, deploymentFilter }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setExportError(failure?.error ?? "Unable to export bundles.");
        return;
      }

      await downloadResponse(response, "bundles.csv");
    } catch {
      setExportError("Unable to export bundles. Please retry.");
    } finally {
      setExportPending(false);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col border-r border-foreground/10">
      <div
        className={cn(
          "absolute inset-x-0 top-0 z-10 p-4",
          "flex flex-col gap-2",
          "border-b border-foreground/10 bg-background/30 backdrop-blur-sm",
        )}
      >
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search bundles"
            placeholder="Search by bundle, user, or device"
            className="flex-1"
            maxLength={120}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button
            onClick={openCreate}
            disabled={isPending}
            title="Create bundle"
            aria-label="Create bundle"
          >
            <Plus />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-busy={exportPending}
            title="Export bundles into csv"
            disabled={exportPending}
            onClick={() => void exportBundles()}
          >
            <Download
              aria-hidden
              className={exportPending ? "motion-safe:bounce" : undefined}
            />
          </Button>
          {exportError && (
            <Toast
              variant="error"
              message={exportError}
              onDismiss={() => setExportError("")}
            />
          )}
        </div>
        <div className="grid grid-cols-3 md:grid-cols-4 items-center gap-2">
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
        </div>
      </div>
      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto px-4 pt-30 pb-4",
          "grid grid-cols-1 content-start gap-0.5 sm:grid-cols-2 lg:grid-cols-1",
        )}
      >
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
