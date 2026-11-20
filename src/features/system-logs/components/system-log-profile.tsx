"use client";

import FieldView from "@/components/ui/field-view";
import { Loading } from "@/components/ui/loading";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import { formatLogDate, logTypeLabel } from "@/features/system-logs/lib/format";

export const SystemLogProfile = () => {
  const { selected, detailLoading } = useSystemLogs();
  if (detailLoading)
    return <Loading label="Loading system log details" className="min-h-24" />;
  if (!selected) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="System log ID" value={selected.id} />
        <FieldView label="Event type" value={logTypeLabel(selected.type)} />
        <FieldView
          label="Created at"
          value={formatLogDate(selected.created_at)}
        />
      </div>
      <FieldView label="Summary" value={selected.title} />
      <section className="space-y-3" aria-label="System log metadata">
        <h3 className="text-sm font-medium">Metadata</h3>
        <pre className="max-w-full overflow-x-auto rounded-sm border border-border bg-surface p-4 font-mono text-xs leading-relaxed">
          <code>{JSON.stringify(selected.metadata, null, 2)}</code>
        </pre>
      </section>
    </div>
  );
};
