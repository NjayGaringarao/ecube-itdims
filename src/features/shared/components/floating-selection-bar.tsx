"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/utils/style";
import { X } from "lucide-react";

type FloatingSelectionBarProps = {
  count: number;
  total: number;
  isPending: boolean;
  onSelectAll: () => void;
  onCancel: () => void;
  onAdd: () => void;
  className?: string;
  selectionLabel?: string;
  selectAllLabel?: string;
  addLabel?: string;
};

export function FloatingSelectionBar({
  count,
  total,
  isPending,
  onSelectAll,
  onCancel,
  onAdd,
  className,
  selectionLabel,
  selectAllLabel = "Select loaded",
  addLabel = "Add to print queue",
}: FloatingSelectionBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Sticker selection"
      className={cn(
        "w-full z-40 flex flex-wrap gap-2 rounded-md border border-border bg-background/30 p-2 shadow-lg backdrop-blur-sm",
        className,
      )}
    >
      <div className="w-full flex flex-row justify-between items-center">
        <span
          role="status"
          aria-live="polite"
          className="px-1 text-sm font-medium"
        >
          {selectionLabel ?? `${count} selected`}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={onCancel}
        >
          <X />
        </Button>
      </div>

      <div className="w-full flex flex-row justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending || total === 0 || count === total}
          onClick={onSelectAll}
        >
          {selectAllLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isPending || count === 0}
          onClick={onAdd}
        >
          {isPending ? "Adding…" : addLabel}
        </Button>
      </div>
    </div>
  );
}
