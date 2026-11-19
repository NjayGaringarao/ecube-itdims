// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { requireManager } from "@/features/app-shell/lib/actor";
import DeploymentWorkspace from "@/features/deployment/components/deployment-workspace";
import { DeploymentProvider } from "@/features/deployment/context/deployment-provider";

async function DeploymentPage() {
  await requireManager();

  return (
    <DeploymentProvider>
      <DeploymentWorkspace />
    </DeploymentProvider>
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
      <DeploymentPage />
    </Suspense>
  );
}
