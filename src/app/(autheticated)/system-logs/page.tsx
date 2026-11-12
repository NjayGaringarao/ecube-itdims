import SystemLogsManagement from "@/features/system-logs/components/system-logs-management";
import { SystemLogsProvider } from "@/features/system-logs/context/system-logs-provider";

export default function SystemLogsPage() {
  return (
    <SystemLogsProvider>
      <SystemLogsManagement />
    </SystemLogsProvider>
  );
}
