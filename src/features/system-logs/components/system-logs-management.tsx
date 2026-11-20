"use client";

import { ScrollText } from "lucide-react";
import { ManagementContainer } from "@/components/layout/management-container";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import { SystemLogsList } from "./system-logs-list";
import { SystemLogProfile } from "./system-log-profile";
import { Toast } from "@/components/ui/toast";

const SystemLogsManagement = () => {
  const { selectedId, close, notification, dismissNotification } =
    useSystemLogs();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={<SystemLogsList />}
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <ScrollText className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a system log</p>
            <p className="mt-1 text-sm">
              View the recorded event in readable language.
            </p>
          </div>
        }
        panel={{
          open: selectedId !== null,
          title: "System log details",
          description: "Recorded events are read-only.",
          onOpenChange: (open) => {
            if (!open) close();
          },
          content: selectedId ? <SystemLogProfile /> : null,
        }}
      />
      {notification && (
        <Toast
          key={notification.id}
          variant="error"
          message={notification.message}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </div>
  );
};

export default SystemLogsManagement;
