"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useActionState,
  startTransition,
  type ReactNode,
} from "react";
import { loadDeployment } from "../actions/load-deployment";
import { placeBundle } from "../actions/place-bundle";
import { savePlacement } from "../actions/save-placement";
import { moveDeployment } from "../actions/move-deployment";
import { swapDeployments } from "../actions/swap-deployments";
import { removePlacement } from "../actions/remove-placement";
import { createId } from "@/utils/create-id";
import type {
  DeploymentState,
  DeploymentAction,
} from "@/features/deployment/lib/deployment-state";
import { applyDeploymentAction } from "@/features/deployment/lib/deployment-actions";
import type { Cell } from "@/features/deployment/lib/types";
import { containsCell, gridBounds } from "@/features/deployment/lib/geometry";
import {
  DeploymentContext,
  type DeploymentNotification,
  type PlacementDraft,
} from "./deployment-context";
const initialState: DeploymentState = {
  users: [],
  devices: [],
  bundles: [],
  userBundles: [],
  rooms: [],
  deployments: [],
};
const emptyDraft = (): PlacementDraft => ({
  id: "",
  name: "",
  deployment_id: null,
  user_ids: [],
  device_ids: [],
  error: "",
  deploymentName: "",
  deploymentType: "WORKSTATION",
});
type DeploymentMapAction =
  | { type: "reload" }
  | {
      type: "save" | "move" | "remove";
      action: DeploymentAction;
      successMessage: string;
      closeOnSuccess: boolean;
      draftError: boolean;
    };
type DeploymentMapActionResult = {
  error: string | null;
  isMapError: boolean;
};
const initialDeploymentMapActionResult: DeploymentMapActionResult = {
  error: null,
  isMapError: false,
};
export const DeploymentProvider = ({ children }: { children: ReactNode }) => {
  const [deploymentData, setDeploymentData] = useState(initialState);
  const current = useRef(deploymentData);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const isDeploymentMapActionInProgress = useRef(false);
  const isReconciliationRequired = useRef(false);
  const expected = useRef<string | null>(null);
  const request = useRef(0);

  const [deploymentNotification, setDeploymentNotification] =
    useState<DeploymentNotification | null>(null);
  const notificationId = useRef(0);
  const notify = useCallback(
    (message: string, variant: "success" | "error" = "success") => {
      setDeploymentNotification({
        id: ++notificationId.current,
        message,
        variant,
      });
    },
    [],
  );
  const [selectedCell, setSelectedCell] = useState<Cell | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [placementDraft, setPlacementDraft] =
    useState<PlacementDraft>(emptyDraft);
  const [isRemoveDeploymentDialogOpen, setIsRemoveDeploymentDialogOpen] =
    useState(false);
  const [isUserPickerOpen, setIsUserPickerOpen] = useState(false);
  const [isDevicePickerOpen, setIsDevicePickerOpen] = useState(false);
  const [userPickerSearchQuery, setUserPickerSearchQuery] = useState("");
  const [devicePickerSearchQuery, setDevicePickerSearchQuery] = useState("");
  const [devicePickerTypeFilter, setDevicePickerTypeFilter] = useState("all");
  const [isBundlePickerOpen, setIsBundlePickerOpen] = useState(false);
  const [bundlePickerSearchQuery, setBundlePickerSearchQuery] = useState("");

  const selectedDeployment =
    deploymentData.deployments.find((item) => item.id === editingId) ?? null;

  // Handlers

  const selectBundleForPlacement = (id: string) => {
    const bundle = deploymentData.bundles.find(
      (item) => item.id === id && item.deployment_id === null,
    );
    if (!bundle || isDeploymentMapActionInProgress.current) return;
    expected.current = bundle.updated_at;
    setPlacementDraft((current) => ({
      ...current,
      id,
      name: bundle.name,
      user_ids: deploymentData.userBundles
        .filter((link) => link.bundle_id === id)
        .map((link) => link.user_id),
      device_ids: deploymentData.devices
        .filter((device) => device.bundle_id === id)
        .map((device) => device.id),
      error: "",
    }));
  };

  const openDeploymentCellEditor = (target: Cell) => {
    if (isDeploymentMapActionInProgress.current || isBusy || mapError) return;
    if (
      !containsCell(
        gridBounds(
          deploymentData.deployments.filter(
            (item) => item.room_id === selectedRoomId,
          ),
        ),
        target,
      )
    )
      return;
    closeDeploymentEditor();
    setSelectedCell(target);
    const deployment = deploymentData.deployments.find(
      (item) =>
        item.room_id === selectedRoomId &&
        item.coordinate_x === target.x &&
        item.coordinate_y === target.y,
    );
    const bundle =
      deployment &&
      deploymentData.bundles.find(
        (item) => item.deployment_id === deployment.id,
      );
    if (deployment && bundle) {
      expected.current = bundle.updated_at;
      setEditingId(deployment.id);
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
      setPlacementDraft({
        ...emptyDraft(),
        deploymentName: `Workspace ${target.x}, ${target.y}`,
      });
    }
  };

  const saveDeploymentChanges = () => {
    if (!selectedCell) return;
    const now = new Date().toISOString();
    if (editingId) {
      if (!selectedDeployment) {
        notify(
          "This deployment no longer exists. Close and reopen the map cell.",
          "error",
        );
        setPlacementDraft((current) => ({
          ...current,
          error:
            "This deployment no longer exists. Close and reopen the map cell.",
        }));
        return;
      }
      startDeploymentMapAction({
        type: "save",
        successMessage: "Deployment and bundle saved.",
        closeOnSuccess: true,
        draftError: true,
        action: {
          type: "editPlacement",
          deployment: {
            ...selectedDeployment,
            name: placementDraft.deploymentName.trim(),
            type: placementDraft.deploymentType,
          },
          bundle: placementDraft,
          now,
          linkIds: Object.fromEntries(
            placementDraft.user_ids.map((id) => [id, createId()]),
          ),
        },
      });
    } else {
      if (!placementDraft.id) {
        notify("Choose an undeployed bundle.", "error");
        setPlacementDraft((current) => ({
          ...current,
          error: "Choose an undeployed bundle.",
        }));
        return;
      }
      startDeploymentMapAction({
        type: "save",
        successMessage: "Bundle deployed.",
        closeOnSuccess: true,
        draftError: true,
        action: {
          type: "place",
          bundleId: placementDraft.id,
          deployment: {
            id: createId(),
            name: placementDraft.deploymentName.trim(),
            type: placementDraft.deploymentType,
            room_id: selectedRoomId,
            coordinate_x: selectedCell.x,
            coordinate_y: selectedCell.y,
          },
          now,
        },
      });
    }
  };

  const moveDeploymentPlacement = (deploymentId: string, target: Cell) => {
    if (isDeploymentMapActionInProgress.current || isBusy || mapError) return;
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
    startDeploymentMapAction({
      type: "move",
      successMessage: isTargetOccupied
        ? "Bundle locations swapped."
        : "Bundle relocated.",
      closeOnSuccess: false,
      draftError: false,
      action: {
        type: "move",
        deploymentId,
        roomId: selectedRoomId,
        x: target.x,
        y: target.y,
        now: new Date().toISOString(),
      },
    });
  };

  const removeDeploymentPlacement = () => {
    if (!editingId) return;
    startDeploymentMapAction({
      type: "remove",
      successMessage:
        "Bundle removed from the map. Its devices and user assignments are preserved.",
      closeOnSuccess: true,
      draftError: true,
      action: {
        type: "removePlacement",
        deploymentId: editingId,
        now: new Date().toISOString(),
      },
    });
  };

  const selectRoom = (id: string) => {
    if (isDeploymentMapActionInProgress.current) return;
    closeDeploymentEditor();
    setDeploymentNotification(null);
    setSelectedRoomId(id);
  };

  const updatePlacementDraft = (values: Partial<PlacementDraft>) => {
    setPlacementDraft((current) => ({ ...current, ...values }));
  };

  const dismissDeploymentNotification = (id: number) =>
    setDeploymentNotification((current) =>
      current?.id === id ? null : current,
    );

  const closeDeploymentEditor = (force = false) => {
    if (isDeploymentMapActionInProgress.current && !force) return;
    setSelectedCell(null);
    setEditingId(null);
    setPlacementDraft(emptyDraft());
    setIsRemoveDeploymentDialogOpen(false);
    setIsUserPickerOpen(false);
    setIsDevicePickerOpen(false);
    setUserPickerSearchQuery("");
    setDevicePickerSearchQuery("");
    setDevicePickerTypeFilter("all");
    setBundlePickerSearchQuery("");
    setIsBundlePickerOpen(false);
  };

  const refreshDeployment = async () => {
    const sequence = ++request.current;
    try {
      const result = await loadDeployment();
      if (sequence !== request.current)
        return { ok: false as const, error: "" };
      if (!result.ok) return { ok: false as const, error: result.error };
      startTransition(() => {
        current.current = result.state;
        setDeploymentData(result.state);
        setSelectedRoomId((id) =>
          result.state.rooms.some((r) => r.id === id)
            ? id
            : (result.state.rooms[0]?.id ?? ""),
        );
        isReconciliationRequired.current = false;
      });
      return { ok: true as const };
    } catch {
      return sequence === request.current
        ? { ok: false as const, error: "Unable to load the map. Please retry." }
        : { ok: false as const, error: "" };
    }
  };

  const commit = async (action: DeploymentAction) => {
    if (isReconciliationRequired.current)
      return {
        error: "Refresh the map before retrying.",
        mapError: "",
      };
    try {
      applyDeploymentAction(current.current, action);
      const data = current.current;
      let result;
      if (action.type === "place") {
        const b = data.bundles.find((b) => b.id === action.bundleId)!;
        result = await placeBundle({
          id: b.id,
          expected: expected.current,
          room_id: action.deployment.room_id,
          x: action.deployment.coordinate_x,
          y: action.deployment.coordinate_y,
          deploymentName: action.deployment.name,
          deploymentType: action.deployment.type,
        });
      } else if (action.type === "editPlacement") {
        result = await savePlacement({
          ...action.bundle,
          expected: expected.current,
          deployment_id: action.deployment.id,
          deploymentName: action.deployment.name,
          deploymentType: action.deployment.type,
        });
      } else if (action.type === "removePlacement") {
        const b = data.bundles.find(
          (b) => b.deployment_id === action.deploymentId,
        )!;
        result = await removePlacement({
          id: b.id,
          expected: expected.current,
        });
      } else if (action.type === "move") {
        const b = data.bundles.find(
          (b) => b.deployment_id === action.deploymentId,
        )!;
        const destination = data.deployments.find(
          (d) =>
            d.room_id === action.roomId &&
            d.coordinate_x === action.x &&
            d.coordinate_y === action.y,
        );
        if (destination) {
          const other = data.bundles.find(
            (b) => b.deployment_id === destination.id,
          )!;
          result = await swapDeployments({
            id: b.id,
            expected: b.updated_at,
            other_id: other.id,
            other_expected: other.updated_at,
          });
        } else
          result = await moveDeployment({
            id: b.id,
            expected: b.updated_at,
            deployment_id: b.deployment_id,
            room_id: action.roomId,
            x: action.x,
            y: action.y,
          });
      } else return { error: "Unsupported operation.", mapError: "" };
      if (!result.ok) {
        isReconciliationRequired.current = !!result.uncertain;
        return { error: result.error, mapError: "" };
      }
      const refreshed = await refreshDeployment();
      if (!refreshed.ok) {
        isReconciliationRequired.current = true;
        const message =
          "Saved, but the map could not be refreshed. Close and refresh before retrying.";
        return { error: message, mapError: refreshed.error };
      }
      return { error: null, mapError: "" };
    } catch {
      isReconciliationRequired.current = true;
      return {
        error: "Result could not be confirmed. Refresh before retrying.",
        mapError: "",
      };
    }
  };

  const handleDeploymentMapAction = async (
    previousResult: DeploymentMapActionResult,
    deploymentMapAction: DeploymentMapAction,
  ): Promise<DeploymentMapActionResult> => {
    try {
      if (deploymentMapAction.type === "reload") {
        const result = await refreshDeployment();
        if (!result.ok && result.error) notify(result.error, "error");
        return {
          error: result.ok ? null : result.error || null,
          isMapError: !result.ok && !!result.error,
        };
      }

      const result = await commit(deploymentMapAction.action);
      if (result.error) {
        notify(result.error, "error");
        if (deploymentMapAction.draftError)
          startTransition(() =>
            setPlacementDraft((current) => ({
              ...current,
              error: result.error!,
            })),
          );
      } else {
        notify(deploymentMapAction.successMessage);
        if (deploymentMapAction.closeOnSuccess)
          startTransition(() => closeDeploymentEditor(true));
      }

      const mapError =
        result.mapError ||
        (previousResult.isMapError ? previousResult.error : null);
      return {
        error: mapError ?? result.error,
        isMapError: !!mapError,
      };
    } catch {
      const error = "The operation could not be completed. Please retry.";
      notify(error, "error");
      return {
        error,
        isMapError: previousResult.isMapError,
      };
    }
  };

  const [
    deploymentMapActionResult,
    dispatchDeploymentMapAction,
    isDeploymentMapActionPending,
  ] = useActionState(
    handleDeploymentMapAction,
    initialDeploymentMapActionResult,
  );
  const isBusy = isDeploymentMapActionPending;
  const mapError = deploymentMapActionResult.isMapError
    ? (deploymentMapActionResult.error ?? "")
    : "";

  // Callbacks
  const startDeploymentMapAction = useCallback(
    (action: DeploymentMapAction) => {
      if (isDeploymentMapActionInProgress.current) return;
      isDeploymentMapActionInProgress.current = true;
      startTransition(() => dispatchDeploymentMapAction(action));
    },
    [dispatchDeploymentMapAction],
  );

  const reloadDeploymentMap = useCallback(
    () => startDeploymentMapAction({ type: "reload" }),
    [startDeploymentMapAction],
  );

  // Use effects
  useEffect(() => {
    if (!isDeploymentMapActionPending) isDeploymentMapActionInProgress.current = false;
  }, [isDeploymentMapActionPending]);

  useEffect(() => {
    const requests = request;
    const timer = setTimeout(reloadDeploymentMap, 0);
    const focus = () => {
      if (!isDeploymentMapActionInProgress.current) reloadDeploymentMap();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      requests.current++;
      window.removeEventListener("focus", focus);
    };
  }, [reloadDeploymentMap]);

  useEffect(() => {
    if (!isUserPickerOpen && !isDevicePickerOpen && !isBundlePickerOpen) return;
    const timer = setTimeout(() => {
      if (!isDeploymentMapActionInProgress.current) reloadDeploymentMap();
    }, 0);
    return () => clearTimeout(timer);
  }, [
    isUserPickerOpen,
    isDevicePickerOpen,
    isBundlePickerOpen,
    reloadDeploymentMap,
  ]);

  return (
    <DeploymentContext.Provider
      value={{
        isBusy,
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
        isRemoveDeploymentDialogOpen,
        setIsRemoveDeploymentDialogOpen,
        removeDeploymentPlacement,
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
