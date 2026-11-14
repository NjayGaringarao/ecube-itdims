"use client";

import { ScrollText } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Select } from "@/components/ui/select";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import { formatLogDate, logTypeLabel } from "@/features/system-logs/lib/format";

export function SystemLogsList() {
  const {
    systemLogs,
    filteredSystemLogs,
    types,
    query,
    type,
    sortOrder,
    setSortOrder,
    selected,
    setQuery,
    setType,
    selectSystemLog,
    clearFilters,
  } = useSystemLogs();
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <h2 className="text-xl font-semibold">System logs</h2>
      <Input
        id="log-search"
        aria-label="Search system logs"
        placeholder="Search by ID, event, user, or device"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-2 -mt-2">
        <Select
          id="log-type"
          aria-label="Filter by event type"
          size="xs"
          value={type}
          className="w-auto"
          onChange={(event) => setType(event.target.value)}
        >
          <option value="all">All events</option>
          {types.map((value) => (
            <option key={value} value={value}>
              {logTypeLabel(value)}
            </option>
          ))}
        </Select>

        <Select
          id="log-sort"
          aria-label="Sort system logs"
          size="xs"
          value={sortOrder}
          className="w-auto"
          onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)}
        >
          <option value="date-desc">Newest to Oldest</option>
          <option value="date-asc">Oldest to Newest</option>
        </Select>
      </div>

      <div className="min-h-0 flex-1 flex flex-col gap-0.5 overflow-y-auto pb-4">
        {filteredSystemLogs.map((log) => (
          <ListItemSmall
            key={log.id}
            title={log.title}
            subtitle={[formatLogDate(log.created_at)]}
            annotations={
              <div className="flex flex-col items-center text-[10px] text-muted-foreground flex flex-col -space-y-1 text-center">
                {logTypeLabel(log.type)
                  .split(/\s+/)
                  .map((word, index) => (
                    <span key={index}>{word}</span>
                  ))}
              </div>
            }
            icon={<ScrollText className="size-6 text-background" />}
            isSelected={selected?.id === log.id}
            onClick={() => selectSystemLog(log)}
          />
        ))}
        {!filteredSystemLogs.length && (
          <div className="py-12 text-center">
            <p className="font-medium">No system logs found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or event type.
            </p>
            <Button variant="outline" className="mt-3" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        Showing {filteredSystemLogs.length} of {systemLogs.length} system logs
      </p>
    </div>
  );
}
