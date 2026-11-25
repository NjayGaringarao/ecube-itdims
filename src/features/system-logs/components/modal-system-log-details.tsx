"use client";

import { useRef } from "react";
import { AppDialog } from "@/components/ui/app-dialog";
import FieldView from "@/components/ui/field-view";
import { Loading } from "@/components/ui/loading";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import { formatLogDate, logTypeLabel } from "@/features/system-logs/lib/format";
import { interpretSystemLog } from "@/features/system-logs/lib/interpret";

export const ModalSystemLogDetails = () => {
  const { selectedId, selected, isDetailLoading, close } = useSystemLogs();
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const interpreted = selected ? interpretSystemLog(selected) : null;

  return (
    <AppDialog
      open={selectedId !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title="System log details"
      variant="floating-large"
      contentClassName="p-4 md:p-6"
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
    >
      {isDetailLoading ? (
        <Loading label="Loading system log details" className="min-h-24" />
      ) : selected && interpreted ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
            <FieldView label="System log ID" value={selected.id} />
            <FieldView label="Event type" value={logTypeLabel(selected.type)} />
            <FieldView
              label="Created at"
              value={formatLogDate(selected.created_at)}
            />
          </div>
          <FieldView label="Summary" value={interpreted.summary} />
          {interpreted.details.length > 0 && (
            <section className="space-y-2" aria-label="Event details">
              <h3 className="text-sm font-medium">Details</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {interpreted.details.map((detail, index) => (
                  <li key={`${index}-${detail}`}>{detail}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            <FieldView label="Recorded by" value={interpreted.actor} />
            <FieldView label="Source" value={interpreted.source} />
          </div>
          <details className="rounded-sm border border-border bg-surface p-4">
            <summary className="cursor-pointer text-sm font-medium">
              Technical metadata
            </summary>
            <pre className="mt-3 max-w-full overflow-x-auto font-mono text-xs leading-relaxed">
              <code>{JSON.stringify(selected.metadata, null, 2)}</code>
            </pre>
          </details>
        </div>
      ) : null}
    </AppDialog>
  );
};
