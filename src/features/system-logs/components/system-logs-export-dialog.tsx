"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SystemLogsQuery } from "../lib/contracts";

type Props = Omit<SystemLogsQuery, "after"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SystemLogsExportDialog({
  open,
  onOpenChange,
  ...filters
}: Props) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const exportLogs = async () => {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/system-logs/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...filters, startDate, endDate }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(failure?.error ?? "Unable to export system logs.");
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? "system-logs.csv";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setError("");
      onOpenChange(false);
    } catch {
      setError("Unable to export system logs. Please retry.");
    } finally {
      setPending(false);
    }
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
        if (!next) setError("");
      }}
      onOpenAutoFocus={() => {
        returnFocusRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      }}
      onCloseAutoFocus={(event) => {
        const returnFocus = returnFocusRef.current;
        returnFocusRef.current = null;
        if (!returnFocus?.isConnected) return;
        event.preventDefault();
        returnFocus.focus();
      }}
      title="Export system logs"
      contentClassName="p-4"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="export-start-date">Start date</Label>
            <Input
              id="export-start-date"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              disabled={pending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-end-date">End date</Label>
            <Input
              id="export-end-date"
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              disabled={pending}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Leave both dates empty to export all records matching the current search and event filter.
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" disabled={pending} onClick={() => void exportLogs()}>
            <Download />
            {pending ? "Exporting…" : "Export CSV"}
          </Button>
        </div>
      </div>
    </AppDialog>
  );
}
