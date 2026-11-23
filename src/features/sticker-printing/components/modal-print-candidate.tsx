"use client";

import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import FieldView from "@/components/ui/field-view";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useStickerPrinting } from "../context/use-sticker-printing";
import { StickerLabel } from "./sticker-label";
import { stickerLabelWarnings } from "../lib/sticker-label-validation";
import type { PrintCandidate } from "../lib/types";

function PrintCandidateContent({
  selected,
  error,
}: {
  selected: PrintCandidate;
  error: string;
}) {
  const { isPending, removingId, updateCopies } = useStickerPrinting();
  const warnings = stickerLabelWarnings(selected);

  return (
    <div className="space-y-5">
      {warnings.length > 0 && (
        <div role="alert" className="rounded-sm border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <p className="font-medium">Review text fit before printing.</p>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FieldView label="Device ID" value={selected.device_id} />
        <FieldView label="Template" value={enumLabel(selected.template)} />
        <FieldView label="Device type" value={enumLabel(selected.device_type)} />
        <FieldView label="Status" value={enumLabel(selected.device_status)} />
        <FieldView label="Official bundle" value={selected.bundle_name} />
        <FieldView label="Printed users" value={selected.user_label ?? "No assigned users"} />
      </div>
      <div className="flex items-center overflow-x-auto rounded-sm border bg-white p-4">
        <StickerLabel sticker={selected} className="zoom-[1.8]" />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm">Copies</span>
        <Input
          key={selected.copies}
          type="number"
          min={1}
          max={10}
          step={1}
          defaultValue={selected.copies}
          aria-label={`Sticker copies for ${selected.device_id}`}
          className="h-7 w-16 px-2 text-xs"
          disabled={isPending || removingId !== null}
          onBlur={({ currentTarget }) => {
            const copies = currentTarget.valueAsNumber;
            currentTarget.value = String(selected.copies);
            if (Number.isInteger(copies) && copies >= 1 && copies <= 10 && copies !== selected.copies)
              updateCopies(selected.device_id, copies);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function ModalPrintCandidate() {
  const { selected, closeSelected, error } =
    useStickerPrinting();

  return (
    <AppDialog
      open={selected !== null}
      onOpenChange={(open) => {
        if (!open) closeSelected();
      }}
      title={selected ? `Sticker ${selected.device_id}` : "Sticker details"}
      variant="floating-medium"
      contentClassName="p-4 md:p-6"
    >
      {selected && (
        <PrintCandidateContent
          key={selected.device_id}
          selected={selected}
          error={error}
        />
      )}
    </AppDialog>
  );
}
