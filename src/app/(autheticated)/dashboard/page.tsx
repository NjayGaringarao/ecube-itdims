// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { requireActor } from "@/features/app-shell/lib/actor";
import DashboardWorkspace from "@/features/dashboard/components/dashboard-workspace";
import { DashboardProvider } from "@/features/dashboard/context/dashboard-provider";

async function DashboardPage() {
  await requireActor();

  return (
    <DashboardProvider>
      <DashboardWorkspace />
    </DashboardProvider>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-4">
          Loading...
        </p>
      }
    >
      <DashboardPage />
    </Suspense>
  );
}
