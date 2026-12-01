"use client";

import { startTransition, useCallback, useRef, useState } from "react";
import { loadDeployment } from "@/features/deployment/actions/load-deployment";
import type { DeploymentState } from "@/features/deployment/lib/deployment-state";

const initialDeploymentData: DeploymentState = {
  users: [],
  devices: [],
  bundles: [],
  userBundles: [],
  rooms: [],
  deployments: [],
};

export type DeploymentRefreshResult =
  | { ok: true }
  | { ok: false; error: string; superseded?: boolean };

type UseDeploymentDataOptions = {
  notify: (message: string, variant?: "success" | "error") => void;
};

export const useDeploymentData = ({ notify }: UseDeploymentDataOptions) => {
  const [deploymentData, setDeploymentData] =
    useState(initialDeploymentData);
  const currentDeploymentData = useRef(deploymentData);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [mapError, setMapError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestSequence = useRef(0);

  const refreshDeploymentData = useCallback(async (): Promise<DeploymentRefreshResult> => {
    const sequence = ++requestSequence.current;
    setIsLoading(true);

    try {
      const result = await loadDeployment();
      if (sequence !== requestSequence.current)
        return { ok: false, error: "", superseded: true };

      if (!result.ok) {
        setMapError(result.error);
        notify(result.error, "error");
        return { ok: false, error: result.error };
      }

      startTransition(() => {
        currentDeploymentData.current = result.state;
        setDeploymentData(result.state);
        setSelectedRoomId((currentRoomId) =>
          result.state.rooms.some((room) => room.id === currentRoomId)
            ? currentRoomId
            : (result.state.rooms[0]?.id ?? ""),
        );
        setMapError("");
        setRefreshVersion((version) => version + 1);
      });
      return { ok: true };
    } catch {
      if (sequence !== requestSequence.current)
        return { ok: false, error: "", superseded: true };

      const error = "Unable to load the map. Please retry.";
      setMapError(error);
      notify(error, "error");
      return { ok: false, error };
    } finally {
      if (sequence === requestSequence.current) setIsLoading(false);
    }
  }, [notify]);

  const getLatestDeploymentData = useCallback(
    () => currentDeploymentData.current,
    [],
  );

  const invalidatePendingRefreshes = useCallback(() => {
    requestSequence.current++;
  }, []);

  return {
    deploymentData,
    selectedRoomId,
    setSelectedRoomId,
    isLoading,
    mapError,
    refreshVersion,
    refreshDeploymentData,
    getLatestDeploymentData,
    invalidatePendingRefreshes,
  };
};
