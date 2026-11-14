"use client";

import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";

export default function DeploymentWorkspace() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <DeploymentMap />
      <ModalCreateDeployment />
      <ModalEditDeployment />
    </div>
  );
}
