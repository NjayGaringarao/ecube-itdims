"use client";

import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";
import { Toast } from "@/components/ui/toast";
import { useDeployment } from "../context/use-deployment";
import { roomMapPlacements } from "../lib/room-map-placements";
import { ActionReasonDialog } from "@/features/shared/components/action-reason-dialog";

const DeploymentWorkspace = () => {
  const {
    deploymentNotification,
    dismissDeploymentNotification,
    deploymentData,
    selectedRoomId,
    selectRoom,
    openDeploymentCellEditor,
    moveDeploymentPlacement,
    isBusy,
    isPending,
    mapError,
    reloadDeploymentMap,
    isReasonDialogOpen,
    cancelReason,
    confirmReason,
  } = useDeployment();
  const placements = roomMapPlacements(deploymentData, selectedRoomId);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <DeploymentMap
        mode="control"
        roomId={selectedRoomId}
        rooms={deploymentData.rooms}
        placements={placements}
        setRoom={selectRoom}
        openCell={openDeploymentCellEditor}
        move={moveDeploymentPlacement}
        isBusy={isBusy}
        error={mapError}
        reload={reloadDeploymentMap}
      />
      <ModalCreateDeployment />
      <ModalEditDeployment />
      <ActionReasonDialog
        open={isReasonDialogOpen}
        isPending={isPending}
        onCancel={cancelReason}
        onConfirm={confirmReason}
      />
      {deploymentNotification && (
        <Toast
          key={deploymentNotification.id}
          position="top-right"
          message={deploymentNotification.message}
          variant={deploymentNotification.variant}
          onDismiss={() =>
            dismissDeploymentNotification(deploymentNotification.id)
          }
        />
      )}
    </div>
  );
};

export default DeploymentWorkspace;
