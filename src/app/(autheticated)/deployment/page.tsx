import DeploymentWorkspace from "@/features/deployment/components/deployment-workspace";
import { DeploymentProvider } from "@/features/deployment/context/deployment-provider";

export default function DeploymentPage() {
  return (
    <DeploymentProvider>
      <DeploymentWorkspace />
    </DeploymentProvider>
  );
}
