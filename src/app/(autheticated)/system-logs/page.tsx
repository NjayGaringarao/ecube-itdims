// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import SystemLogsWorkspace from "@/features/system-logs/components/system-logs-workspace";
import { SystemLogsProvider } from "@/features/system-logs/context/system-logs-provider";

async function SystemLogsPage() {
  await requireManager();

  return (
    <SystemLogsProvider>
      <SystemLogsWorkspace />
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
