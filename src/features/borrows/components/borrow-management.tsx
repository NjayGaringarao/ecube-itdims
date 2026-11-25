"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { useBorrows } from "../context/use-borrows";
import { ActiveBorrows } from "./active-borrows";
import { BorrowForm } from "./borrow-form";

export function BorrowManagement() {
  const { activeBorrows, isPending, error, notice, dismissError, dismissNotice, reload, isUncertain } = useBorrows();

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        {!activeBorrows && (
          <Button className="self-start" variant="outline" disabled={isPending} onClick={reload}>
            Reload borrowing details
          </Button>
        )}
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search active borrows"
            placeholder="Search active borrows"
            className="min-w-0 flex-1"
            maxLength={120}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button disabled={isPending || (!activeBorrows && !isUncertain)} onClick={() => setCreateOpen(true)}>
            <Plus />
            Create borrow
          </Button>
        </div>
        <ActiveBorrows query={query} />
        <BorrowForm open={createOpen} onOpenChange={setCreateOpen} />
      </div>
      {error ? (
        <Toast key={`error-${error}`} variant="error" message={error} onDismiss={dismissError} />
      ) : notice ? (
        <Toast key={`success-${notice}`} variant="success" message={notice} onDismiss={dismissNotice} />
      ) : null}
    </div>
  );
}
