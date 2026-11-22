"use client";

import { DeploymentMap } from "./deployment-map";
import { ModalCreateDeployment } from "./modal-create-deployment";
import { ModalEditDeployment } from "./modal-edit-deployment";
import { Toast } from "@/components/ui/toast";
import { useDeployment } from "../context/use-deployment";

const DeploymentWorkspace = () => {
  const {
    notification, dismissNotification, state, roomId, setRoom,
    openCell, move, isLoading, isPending, error, reload,
  } = useDeployment();
  const bundlesByPlacement = new Map(
    state.bundles.map((bundle) => [bundle.deployment_id, bundle]),
  );
  const placements = state.deployments
    .filter((placement) => placement.room_id === roomId)
    .map((placement) => {
      const bundle = bundlesByPlacement.get(placement.id);
      if (!bundle) return placement;
      const members = new Set(
        state.userBundles
          .filter((link) => link.bundle_id === bundle.id)
          .map((link) => link.user_id),
      );
      return {
        ...placement,
        label: {
          bundle: bundle.name,
          deployment: placement.name,
          members: state.users
            .filter((user) => members.has(user.id))
            .map((user) => user.name)
            .filter(Boolean)
            .join(", "),
        },
      };
    });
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
