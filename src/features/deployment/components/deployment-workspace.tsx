"use client";

import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";
import { Toast } from "@/components/ui/toast";
import { useDeployment } from "../context/use-deployment";

const DeploymentWorkspace = () => {
  const { notification, dismissNotification } = useDeployment();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <DeploymentMap />
      <ModalCreateDeployment />
      <ModalEditDeployment />
      {notification && (
        <Toast
          key={notification.id}
          position="top-right"
          message={notification.message}
          variant={notification.variant}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </div>
  );
};

export default DeploymentWorkspace;
