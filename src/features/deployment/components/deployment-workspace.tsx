"use client";

import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";
import { Toast } from "@/components/ui/toast";
import { useDeployment } from "../context/use-deployment";
import { roomMapPlacements } from "../lib/room-map-placements";

const DeploymentWorkspace = () => {
  const {
    notification, dismissNotification, state, roomId, setRoom,
    openCell, move, isLoading, isPending, error, reload,
  } = useDeployment();
  const placements = roomMapPlacements(state, roomId);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <DeploymentMap
        mode="control"
        roomId={roomId}
        rooms={state.rooms}
        placements={placements}
        setRoom={setRoom}
        openCell={openCell}
        move={move}
        loading={isLoading}
        pending={isPending}
        error={error}
        reload={reload}
      />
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
