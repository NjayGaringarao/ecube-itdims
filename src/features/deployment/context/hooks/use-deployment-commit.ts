"use client";

import {
  startTransition,
  useActionState,
  useCallback,
  useRef,
} from "react";
import { placeBundle } from "@/features/deployment/actions/place-bundle";
import { removePlacement } from "@/features/deployment/actions/remove-placement";
import { savePlacement } from "@/features/deployment/actions/save-placement";
import { moveDeployment } from "@/features/deployment/actions/move-deployment";
import { swapDeployments } from "@/features/deployment/actions/swap-deployments";
import { applyDeploymentAction } from "@/features/deployment/lib/deployment-actions";
import type {
  DeploymentAction,
  DeploymentState,
} from "@/features/deployment/lib/deployment-state";
import type { DeploymentRefreshResult } from "./use-deployment-data";
import { useActionReason } from "@/features/shared/hooks/use-action-reason";

export type DeploymentCommitRequest = {
  action: DeploymentAction;
  successMessage: string;
  closeOnSuccess: boolean;
  draftError: boolean;
};

type ConfirmedDeploymentCommitRequest = DeploymentCommitRequest & {
  reason: string;
};

type DeploymentCommitResult = {
  error: string | null;
};

type MutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string; uncertain?: boolean };

type UseDeploymentCommitOptions = {
  getLatestDeploymentData: () => DeploymentState;
  refreshDeploymentData: () => Promise<DeploymentRefreshResult>;
  refreshVersion: number;
  notify: (message: string, variant?: "success" | "error") => void;
  closeDeploymentEditor: () => void;
  setPlacementDraftError: (error: string) => void;
};

const initialCommitResult: DeploymentCommitResult = { error: null };

export const useDeploymentCommit = ({
  getLatestDeploymentData,
  refreshDeploymentData,
  refreshVersion,
  notify,
  closeDeploymentEditor,
  setPlacementDraftError,
}: UseDeploymentCommitOptions) => {
  const isDeploymentCommitInProgress = useRef(false);
  const reconciliationRefreshVersion = useRef<number | null>(null);
  const expectedBundleVersion = useRef<string | null>(null);
  const {
    isReasonDialogOpen,
    requestReason,
    cancelReason: dismissReason,
    confirmReason,
  } = useActionReason();

  const performDeploymentCommit = async (
    action: DeploymentAction,
    reason: string,
  ) => {
    if (reconciliationRefreshVersion.current !== null) {
      if (refreshVersion <= reconciliationRefreshVersion.current)
        return {
          error: "Refresh the map before retrying.",
        };
      reconciliationRefreshVersion.current = null;
    }

    const data = getLatestDeploymentData();
    try {
      applyDeploymentAction(data, action);
    } catch (error) {
      return {
        error:
          error instanceof Error
            ? error.message
            : "This deployment action is no longer valid. Refresh and retry.",
      };
    }

    try {
      let result: MutationResult;
      if (action.type === "place") {
        const bundle = data.bundles.find(
          (item) => item.id === action.bundleId,
        );
        if (!bundle) return { error: "This bundle no longer exists." };
        result = await placeBundle({
          id: bundle.id,
          expected: expectedBundleVersion.current,
          room_id: action.deployment.room_id,
          x: action.deployment.coordinate_x,
          y: action.deployment.coordinate_y,
          deploymentName: action.deployment.name,
          deploymentType: action.deployment.type,
          reason,
        });
      } else if (action.type === "editPlacement") {
        result = await savePlacement({
          ...action.bundle,
          expected: expectedBundleVersion.current,
          deployment_id: action.deployment.id,
          deploymentName: action.deployment.name,
          deploymentType: action.deployment.type,
          reason,
        });
      } else if (action.type === "removePlacement") {
        const bundle = data.bundles.find(
          (item) => item.deployment_id === action.deploymentId,
        );
        if (!bundle) return { error: "This deployment no longer exists." };
        result = await removePlacement({
          id: bundle.id,
          expected: expectedBundleVersion.current,
          reason,
        });
      } else if (action.type === "move") {
        const bundle = data.bundles.find(
          (item) => item.deployment_id === action.deploymentId,
        );
        if (!bundle) return { error: "The source bundle is no longer deployed." };
        const destination = data.deployments.find(
          (deployment) =>
            deployment.room_id === action.roomId &&
            deployment.coordinate_x === action.x &&
            deployment.coordinate_y === action.y,
        );
        if (destination) {
          const otherBundle = data.bundles.find(
            (item) => item.deployment_id === destination.id,
          );
          if (!otherBundle)
            return { error: "The target bundle is no longer deployed." };
          result = await swapDeployments({
            id: bundle.id,
            expected: bundle.updated_at,
            other_id: otherBundle.id,
            other_expected: otherBundle.updated_at,
            reason,
          });
        } else {
          result = await moveDeployment({
            id: bundle.id,
            expected: bundle.updated_at,
            deployment_id: bundle.deployment_id,
            room_id: action.roomId,
            x: action.x,
            y: action.y,
            reason,
          });
        }
      } else {
        return { error: "Unsupported deployment action." };
      }

      if (!result.ok) {
        if (result.uncertain)
          reconciliationRefreshVersion.current = refreshVersion;
        return {
          error: result.error,
        };
      }

      const refreshed = await refreshDeploymentData();
      if (!refreshed.ok) {
        reconciliationRefreshVersion.current = refreshVersion;
        return {
          error:
            "Saved, but the map could not be refreshed. Close and refresh before retrying.",
        };
      }

      reconciliationRefreshVersion.current = null;
      expectedBundleVersion.current = null;
      return { error: null };
    } catch {
      reconciliationRefreshVersion.current = refreshVersion;
      return {
        error: "Result could not be confirmed. Refresh before retrying.",
      };
    }
  };

  const [, dispatchDeploymentCommit, isPending] = useActionState(
    async (
      _previous: DeploymentCommitResult,
      request: ConfirmedDeploymentCommitRequest,
    ): Promise<DeploymentCommitResult> => {
      try {
        const commit = await performDeploymentCommit(
          request.action,
          request.reason,
        );
        if (commit.error) {
          notify(commit.error, "error");
          if (request.draftError)
            startTransition(() => setPlacementDraftError(commit.error!));
        } else {
          notify(request.successMessage);
          expectedBundleVersion.current = null;
          if (request.closeOnSuccess)
            startTransition(() => closeDeploymentEditor());
        }
        return { error: commit.error };
      } finally {
        isDeploymentCommitInProgress.current = false;
      }
    },
    initialCommitResult,
  );

  const startDeploymentCommit = useCallback(
    (request: DeploymentCommitRequest) => {
      if (isDeploymentCommitInProgress.current || isPending) return;
      isDeploymentCommitInProgress.current = true;
      requestReason((reason) => {
        startTransition(() =>
          dispatchDeploymentCommit({ ...request, reason }),
        );
      });
    },
    [dispatchDeploymentCommit, isPending, requestReason],
  );

  const cancelReason = useCallback(() => {
    dismissReason();
    isDeploymentCommitInProgress.current = false;
  }, [dismissReason]);

  const isInProgress = useCallback(
    () => isDeploymentCommitInProgress.current,
    [],
  );

  const captureExpectedBundleVersion = useCallback((version: string | null) => {
    expectedBundleVersion.current = version;
  }, []);

  const clearExpectedBundleVersion = useCallback(() => {
    expectedBundleVersion.current = null;
  }, []);

  return {
    isPending,
    isInProgress,
    startDeploymentCommit,
    isReasonDialogOpen,
    cancelReason,
    confirmReason,
    captureExpectedBundleVersion,
    clearExpectedBundleVersion,
  };
};
