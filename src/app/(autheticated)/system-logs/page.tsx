// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import SystemLogsManagement from "@/features/system-logs/components/system-logs-management";
import { SystemLogsProvider } from "@/features/system-logs/context/system-logs-provider";

async function SystemLogsPage() {
  await requireManager();

  return (
    <SystemLogsProvider>
      <SystemLogsManagement />
    </SystemLogsProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SystemLogsPage />
    </Suspense>
  );
}
