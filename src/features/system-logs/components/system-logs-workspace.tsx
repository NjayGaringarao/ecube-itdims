"use client";

import { Toast } from "@/components/ui/toast";
import { useSystemLogs } from "@/features/system-logs/context/use-system-logs";
import { ModalSystemLogDetails } from "./modal-system-log-details";
import { SystemLogsFeed } from "./system-logs-feed";

const SystemLogsWorkspace = () => {
  const { notification, dismissNotification } = useSystemLogs();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SystemLogsFeed />

      <ModalSystemLogDetails />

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

export default SystemLogsWorkspace;
