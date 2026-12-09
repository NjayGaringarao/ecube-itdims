"use client";

import { useCallback, useEffect, type ReactNode } from "react";
import { createId } from "@/utils/create-id";
import type { DeploymentAction } from "@/features/deployment/lib/deployment-state";
import type { Cell } from "@/features/deployment/lib/types";
import { containsCell, gridBounds } from "@/features/deployment/lib/geometry";
import { DeploymentContext } from "./deployment-context";
import { useDeploymentCommit } from "./hooks/use-deployment-commit";
import { useDeploymentData } from "./hooks/use-deployment-data";
import { useDeploymentNotifications } from "./hooks/use-deployment-notifications";
import { useDeploymentUI } from "./hooks/use-deployment-ui";

export const DeploymentProvider = ({ children }: { children: ReactNode }) => {
  const { deploymentNotification, notify, dismissDeploymentNotification } =
    useDeploymentNotifications();

  const {
    deploymentData,
    selectedRoomId,
    setSelectedRoomId,
    isLoading,
    mapError,
    refreshVersion,
    refreshDeploymentData,
    getLatestDeploymentData,
    invalidatePendingRefreshes,
  } = useDeploymentData({ notify });

  const {
    selectedCell,
    setSelectedCell,
    selectedDeploymentId,
    setSelectedDeploymentId,
    placementDraft,
    setPlacementDraft,
    updatePlacementDraft,
    setPlacementDraftError,
    isUserPickerOpen,
    setIsUserPickerOpen,
    isDevicePickerOpen,
    setIsDevicePickerOpen,
    userPickerSearchQuery,
    setUserPickerSearchQuery,
    devicePickerSearchQuery,
    setDevicePickerSearchQuery,
    devicePickerTypeFilter,
    setDevicePickerTypeFilter,
    isBundlePickerOpen,
    setIsBundlePickerOpen,
    bundlePickerSearchQuery,
    setBundlePickerSearchQuery,
    closeDeploymentEditor: resetDeploymentEditor,
  } = useDeploymentUI();

  const selectedDeployment =
    deploymentData.deployments.find(
      (deployment) => deployment.id === selectedDeploymentId,
    ) ?? null;

  const {
    isPending: isCommitPending,
    isInProgress: isDeploymentCommitInProgress,
    startDeploymentCommit,
    isReasonDialogOpen,
    cancelReason,
    confirmReason,
    captureExpectedBundleVersion,
    clearExpectedBundleVersion,
  } = useDeploymentCommit({
    getLatestDeploymentData,
    refreshDeploymentData,
    refreshVersion,
    notify,
    closeDeploymentEditor: resetDeploymentEditor,
    setPlacementDraftError,
  });

  const isBusy = isLoading || isCommitPending || isReasonDialogOpen;

  const reloadDeploymentMap = useCallback(() => {
    if (!isDeploymentCommitInProgress()) void refreshDeploymentData();
  }, [isDeploymentCommitInProgress, refreshDeploymentData]);

  const closeDeploymentEditor = useCallback(() => {
    if (isDeploymentCommitInProgress()) return;
    clearExpectedBundleVersion();
    resetDeploymentEditor();
  }, [
    clearExpectedBundleVersion,
    isDeploymentCommitInProgress,
    resetDeploymentEditor,
  ]);

  const selectRoom = useCallback(
    (roomId: string) => {
      if (isDeploymentCommitInProgress()) return;
      closeDeploymentEditor();
      if (deploymentNotification)
        dismissDeploymentNotification(deploymentNotification.id);
      setSelectedRoomId(roomId);
    },
    [
      closeDeploymentEditor,
      deploymentNotification,
      dismissDeploymentNotification,
      isDeploymentCommitInProgress,
      setSelectedRoomId,
    ],
  );

  const openDeploymentCellEditor = useCallback(
    (target: Cell) => {
      if (isDeploymentCommitInProgress() || isBusy || mapError) return;

      const roomPlacements = deploymentData.deployments.filter(
        (deployment) => deployment.room_id === selectedRoomId,
      );

      if (!containsCell(gridBounds(roomPlacements), target)) return;

      closeDeploymentEditor();

      setSelectedCell(target);

      const deployment = roomPlacements.find(
        (item) =>
          item.coordinate_x === target.x && item.coordinate_y === target.y,
      );

      const bundle = deployment
        ? deploymentData.bundles.find(
            (item) => item.deployment_id === deployment.id,
          )
        : null;

      if (deployment && bundle) {
        captureExpectedBundleVersion(bundle.updated_at);
        setSelectedDeploymentId(deployment.id);
        setPlacementDraft({
          id: bundle.id,
          name: bundle.name,
          deployment_id: deployment.id,
          user_ids: deploymentData.userBundles
            .filter((link) => link.bundle_id === bundle.id)
            .map((link) => link.user_id),
          device_ids: deploymentData.devices
            .filter((device) => device.bundle_id === bundle.id)
            .map((device) => device.id),
          deploymentName: deployment.name,
          deploymentType: deployment.type,
          error: "",
        });
      } else {
        clearExpectedBundleVersion();
        setSelectedDeploymentId(null);
        setPlacementDraft({
          id: "",
          name: "",
          deployment_id: null,
          user_ids: [],
          device_ids: [],
          error: "",
          deploymentName: `Workspace ${target.x}, ${target.y}`,
          deploymentType: "WORKSTATION",
        });
      }
    },
    [
      closeDeploymentEditor,
      captureExpectedBundleVersion,
      clearExpectedBundleVersion,
      deploymentData,
      isBusy,
      isDeploymentCommitInProgress,
      mapError,
      selectedRoomId,
      setPlacementDraft,
      setSelectedCell,
      setSelectedDeploymentId,
    ],
  );

  const selectBundleForPlacement = useCallback(
    (bundleId: string) => {
      const bundle = deploymentData.bundles.find(
        (item) => item.id === bundleId && item.deployment_id === null,
      );
      if (!bundle || isDeploymentCommitInProgress()) return;
      captureExpectedBundleVersion(bundle.updated_at);
      setPlacementDraft((current) => ({
        ...current,
        id: bundle.id,
        name: bundle.name,
        user_ids: deploymentData.userBundles
          .filter((link) => link.bundle_id === bundle.id)
          .map((link) => link.user_id),
        device_ids: deploymentData.devices
          .filter((device) => device.bundle_id === bundle.id)
          .map((device) => device.id),
        error: "",
      }));
    },
    [
      captureExpectedBundleVersion,
      deploymentData,
      isDeploymentCommitInProgress,
      setPlacementDraft,
    ],
  );

  const saveDeploymentChanges = useCallback(() => {
    if (!selectedCell) return;

    const now = new Date().toISOString();

    const draft = placementDraft;

    if (selectedDeploymentId) {
      if (!selectedDeployment) {
        const error =
          "This deployment no longer exists. Close and reopen the map cell.";
        notify(error, "error");
        setPlacementDraftError(error);
        return;
      }

      const action: DeploymentAction = {
        type: "editPlacement",
        deployment: {
          ...selectedDeployment,
          name: draft.deploymentName.trim(),
          type: draft.deploymentType,
        },
        bundle: draft,
        now,
        linkIds: Object.fromEntries(
          draft.user_ids.map((id) => [id, createId()]),
        ),
      };

      startDeploymentCommit({
        action,
        successMessage: "Deployment and bundle saved.",
        closeOnSuccess: true,
        draftError: true,
      });

      return;
    }

    if (!draft.id) {
      const error = "Choose an undeployed bundle.";
      notify(error, "error");
      setPlacementDraftError(error);
      return;
    }

    const action: DeploymentAction = {
      type: "place",
      bundleId: draft.id,
      deployment: {
        id: createId(),
        name: draft.deploymentName.trim(),
        type: draft.deploymentType,
        room_id: selectedRoomId,
        coordinate_x: selectedCell.x,
        coordinate_y: selectedCell.y,
      },
      now,
    };

    startDeploymentCommit({
      action,
      successMessage: "Bundle deployed.",
      closeOnSuccess: true,
      draftError: true,
    });
  }, [
    notify,
    placementDraft,
    selectedDeployment,
    selectedRoomId,
    selectedCell,
    selectedDeploymentId,
    setPlacementDraftError,
    startDeploymentCommit,
  ]);

  const moveDeploymentPlacement = useCallback(
    (deploymentId: string, target: Cell) => {
      if (isDeploymentCommitInProgress() || isBusy || mapError) return;

      const source = deploymentData.deployments.find(
        (item) => item.id === deploymentId,
      );

      if (source?.coordinate_x === target.x && source.coordinate_y === target.y)
        return;

      const isTargetOccupied = deploymentData.deployments.some(
        (item) =>
          item.room_id === selectedRoomId &&
          item.coordinate_x === target.x &&
          item.coordinate_y === target.y,
      );

      const action: DeploymentAction = {
        type: "move",
        deploymentId,
        roomId: selectedRoomId,
        x: target.x,
        y: target.y,
        now: new Date().toISOString(),
      };

      startDeploymentCommit({
        action,
        successMessage: isTargetOccupied
          ? "Bundle locations swapped."
          : "Bundle relocated.",
        closeOnSuccess: false,
        draftError: false,
      });
    },
    [
      deploymentData.deployments,
      isBusy,
      isDeploymentCommitInProgress,
      mapError,
      selectedRoomId,
      startDeploymentCommit,
    ],
  );

  const removeDeploymentPlacement = useCallback(() => {
    if (!selectedDeploymentId) return;

    const action: DeploymentAction = {
      type: "removePlacement",
      deploymentId: selectedDeploymentId,
      now: new Date().toISOString(),
    };

    startDeploymentCommit({
      action,
      successMessage:
        "Bundle removed from the map. Its devices and user assignments are preserved.",
      closeOnSuccess: true,
      draftError: true,
    });
  }, [selectedDeploymentId, startDeploymentCommit]);

  useEffect(() => {
    const timer = setTimeout(reloadDeploymentMap, 0);

    const focus = () => {
      if (!isDeploymentCommitInProgress()) reloadDeploymentMap();
    };

    window.addEventListener("focus", focus);

    return () => {
      clearTimeout(timer);
      invalidatePendingRefreshes();
      window.removeEventListener("focus", focus);
    };
  }, [
    invalidatePendingRefreshes,
    isDeploymentCommitInProgress,
    reloadDeploymentMap,
  ]);

  useEffect(() => {
    if (!isUserPickerOpen && !isDevicePickerOpen && !isBundlePickerOpen) return;

    const timer = setTimeout(() => {
      if (!isDeploymentCommitInProgress()) reloadDeploymentMap();
    }, 0);

    return () => clearTimeout(timer);
  }, [
    isBundlePickerOpen,
    isDevicePickerOpen,
    isDeploymentCommitInProgress,
    isUserPickerOpen,
    reloadDeploymentMap,
  ]);

  return (
    <DeploymentContext.Provider
      value={{
        isBusy,
        isPending: isCommitPending,
        mapError,
        reloadDeploymentMap,
        deploymentData,
        selectedRoomId,
        selectRoom,
        selectedCell,
        selectedDeployment,
        placementDraft,
        updatePlacementDraft,
        openDeploymentCellEditor,
        selectBundleForPlacement,
        closeDeploymentEditor,
        saveDeploymentChanges,
        moveDeploymentPlacement,
        removeDeploymentPlacement,
        isReasonDialogOpen,
        cancelReason,
        confirmReason,
        deploymentNotification,
        dismissDeploymentNotification,
        isUserPickerOpen,
        isDevicePickerOpen,
        setIsUserPickerOpen,
        setIsDevicePickerOpen,
        userPickerSearchQuery,
        devicePickerSearchQuery,
        devicePickerTypeFilter,
        setUserPickerSearchQuery,
        setDevicePickerSearchQuery,
        setDevicePickerTypeFilter,
        isBundlePickerOpen,
        setIsBundlePickerOpen,
        bundlePickerSearchQuery,
        setBundlePickerSearchQuery,
      }}
    >
      {children}
    </DeploymentContext.Provider>
  );
};
