"use client";

import { useState } from "react";
import { ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loading } from "@/components/ui/loading";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import { Select } from "@/components/ui/select";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import {
  formatLogDate,
  formatLogDay,
  formatLogTime,
  logTypeLabel,
} from "@/features/system-logs/lib/format";
import { interpretSystemLog } from "@/features/system-logs/lib/interpret";
import { SystemLogsExportDialog } from "./system-logs-export-dialog";

export const SystemLogsFeed = () => {
  const [exportOpen, setExportOpen] = useState(false);
  const {
    systemLogs,
    isLoading,
    isLoadingMore,
    isFailed,
    isMoreAvailable,
    loadMore,
    refreshSystemLogs,
    categories,
    query,
    category,
    sortOrder,
    setSortOrder,
    selectedId,
    setQuery,
    setCategory,
    selectSystemLog,
    clearFilters,
  } = useSystemLogs();
  const hasActiveFilters = query.trim().length > 0 || category !== "all";

  return (
    <section
      aria-label="System log feed"
      aria-busy={isLoading || isLoadingMore}
      className="relative flex min-h-0 flex-col"
    >
      <div className="sticky top-0 z-50 flex flex-col gap-4 bg-background/30 p-4 backdrop-blur-xs lg:grid lg:grid-cols-[minmax(0,36rem)_auto_auto_auto] lg:items-center lg:justify-start lg:gap-2">
        <div className="flex items-center gap-2 lg:contents">
          <Input
            id="log-search"
            aria-label="Search system logs"
            placeholder="Search logs"
            className="h-11 max-w-xl flex-1 md:h-9"
            maxLength={120}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="lg:col-start-4 lg:row-start-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => setExportOpen(true)}
            >
              <Download />
              Export
            </Button>
          </div>
        </div>

        <div className="-mt-2 flex flex-wrap items-center gap-2 lg:contents">
          <Select
            id="log-category"
            aria-label="Filter by activity"
            size="xs"
            className="w-auto lg:col-start-2 lg:row-start-1 lg:h-9 lg:px-3 lg:py-1 lg:text-sm"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">All activities</option>
            {categories.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>

          <Select
            id="log-sort"
            aria-label="Sort system logs"
            size="xs"
            className="w-auto lg:col-start-3 lg:row-start-1 lg:h-9 lg:px-3 lg:py-1 lg:text-sm"
            value={sortOrder}
            onChange={(event) =>
              setSortOrder(event.target.value as typeof sortOrder)
            }
          >
            <option value="date-desc">Newest to Oldest</option>
            <option value="date-asc">Oldest to Newest</option>
          </Select>
        </div>
      </div>

      <SystemLogsExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        query={query}
        category={category}
        sortOrder={sortOrder}
        onSuccess={refreshSystemLogs}
      />

      {systemLogs.length > 0 && (
        <ul className="divide-y divide-border border-y border-border px-4">
          {systemLogs.map((log) => {
            const interpreted = interpretSystemLog(log);
            const eventType = logTypeLabel(log.type);
            const time = formatLogTime(log.created_at);
            const day = formatLogDay(log.created_at);

            return (
              <li key={log.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={selectedId === log.id}
                  aria-label={`${interpreted.summary}. ${eventType}. ${formatLogDate(log.created_at)}. View details.`}
                  className="group grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-2 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 md:grid-cols-[8rem_minmax(0,1fr)_auto] md:px-3"
                  onClick={() => selectSystemLog(log)}
                >
                  <time
                    dateTime={log.created_at}
                    className="hidden text-sm text-muted-foreground md:col-start-1 md:row-start-1 md:block"
                  >
                    <span className="block font-medium text-foreground">
                      {time}
                    </span>
                    <span className="mt-0.5 block text-xs">{day}</span>
                  </time>

                  <div className="min-w-0 md:col-start-2 md:row-start-1">
                    <p className="wrap-break-word text-sm font-medium leading-relaxed text-foreground">
                      {interpreted.summary}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span>{eventType}</span>
                      <span aria-hidden className="md:hidden">
                        ·
                      </span>
                      <time dateTime={log.created_at} className="md:hidden">
                        {time}, {day}
                      </time>
                    </p>
                  </div>

                  <ChevronRight
                    aria-hidden
                    className="col-start-2 row-start-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 md:col-start-3 md:row-start-1"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {isLoading && (
        <Loading label="Loading system logs" className="min-h-40" />
      )}

      {!isLoading &&
        !isLoadingMore &&
        !isFailed &&
        systemLogs.length === 0 && (
        <div className="py-12 text-center">
          <p className="font-medium">
            {hasActiveFilters
              ? "No matching system logs"
              : "No system logs yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasActiveFilters
              ? "Try another search or activity."
              : "Recorded system activity will appear here."}
          </p>
          {hasActiveFilters && (
            <Button variant="outline" className="mt-3" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      {isMoreAvailable && (
        <LoadMoreButton
          className="self-center my-4 w-1/2"
          loading={isLoadingMore}
          disabled={isLoading}
          onClick={loadMore}
        />
      )}
    </section>
  );
};
