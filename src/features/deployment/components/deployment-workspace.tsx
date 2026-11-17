"use client";

import { useDeployment } from "../context/use-deployment";
import { Button } from "@/components/ui/button";
import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";

const DeploymentWorkspace = () => {
  const { loading, error, pending, reload, notice } = useDeployment();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3" role="status">
        <span>
          {pending ? "Saving..." : loading ? "Loading map..." : error || notice}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || loading}
          onClick={() => void reload()}
        >
          Refresh map
        </Button>
      </div>
      <div
        className={`flex min-h-0 flex-1 flex-col ${pending || loading || error ? "pointer-events-none opacity-60" : ""}`}
      >
        <DeploymentMap />
      </div>
      <ModalCreateDeployment />
      <ModalEditDeployment />
    </div>
  );
};

export default DeploymentWorkspace;
