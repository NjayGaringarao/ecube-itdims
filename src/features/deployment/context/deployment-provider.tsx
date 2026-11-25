"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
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
export const DeploymentProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState(initialState);
  const current = useRef(state);
  const [roomId, setRoomId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const isBusy = useRef(false);
  const isReconciliationRequired = useRef(false);
  const expected = useRef<string | null>(null);
  const request = useRef(0);

  const [notification, setNotification] =
    useState<DeploymentNotification | null>(null);
  const notificationId = useRef(0);
  const notify = useCallback(
    (message: string, variant: "success" | "error" = "success") => {
      setNotification({ id: ++notificationId.current, message, variant });
    },
    [],
  );

  const reload = useCallback(async () => {
    const sequence = ++request.current;
    setIsLoading(true);
    try {
      const result = await loadDeployment();
      if (sequence !== request.current) return false;
      if (!result.ok) {
        setError(result.error);
        notify(result.error, "error");
        return false;
      }
      current.current = result.state;
      setState(result.state);
      setRoomId((id) =>
        result.state.rooms.some((r) => r.id === id)
          ? id
          : (result.state.rooms[0]?.id ?? ""),
      );
      isReconciliationRequired.current = false;
      setError("");
      return true;
    } catch {
      if (sequence === request.current) {
        setError("Unable to load the map. Please retry.");
        notify("Unable to load the map. Please retry.", "error");
      }
      return false;
    } finally {
      if (sequence === request.current) setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    const requests = request;
    const timer = setTimeout(() => void reload(), 0);
    const focus = () => {
      if (!isBusy.current) void reload();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      requests.current++;
      window.removeEventListener("focus", focus);
    };
  }, [reload]);

  const commit = async (action: DeploymentAction) => {
    if (isBusy.current || isReconciliationRequired.current)
      return "Refresh the map before retrying.";
    isBusy.current = true;
    setIsPending(true);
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
      } else return "Unsupported operation.";
      if (!result.ok) {
        isReconciliationRequired.current = !!result.uncertain;
        return result.error;
      }
      if (!(await reload())) {
        isReconciliationRequired.current = true;
        return "Saved, but the map could not be refreshed. Close and refresh before retrying.";
      }
      return null;
    } catch {
      isReconciliationRequired.current = true;
      return "Result could not be confirmed. Refresh before retrying.";
    } finally {
      isBusy.current = false;
      setIsPending(false);
    }
  };

  const [cell, setCell] = useState<Cell | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlacementDraft>(emptyDraft);
  const [isModalRemoveDeploymentVisible, setIsModalRemoveDeploymentVisible] =
    useState(false);
  const [isModalUserPickerVisible, setIsModalUserPickerVisible] =
    useState(false);
  const [isModalDevicePickerVisible, setIsModalDevicePickerVisible] =
    useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceType, setDeviceType] = useState("all");
  const [isModalBundlePickerVisible, setIsModalBundlePickerVisible] =
    useState(false);
  const [bundleQuery, setBundleQuery] = useState("");
  useEffect(() => {
    if (
      !isModalUserPickerVisible &&
      !isModalDevicePickerVisible &&
      !isModalBundlePickerVisible
    )
      return;
    const timer = setTimeout(() => {
      if (!isBusy.current) void reload();
    }, 0);
    return () => clearTimeout(timer);
  }, [
    isModalUserPickerVisible,
    isModalDevicePickerVisible,
    isModalBundlePickerVisible,
    reload,
  ]);
  const editing =
    state.deployments.find((item) => item.id === editingId) ?? null;
  const close = () => {
    if (isBusy.current) return;
    setCell(null);
    setEditingId(null);
    setDraft(emptyDraft());
    setIsModalRemoveDeploymentVisible(false);
    setIsModalUserPickerVisible(false);
    setIsModalDevicePickerVisible(false);
    setUserQuery("");
    setDeviceQuery("");
    setDeviceType("all");
    setBundleQuery("");
    setIsModalBundlePickerVisible(false);
  };
  const chooseBundle = (id: string) => {
    const bundle = state.bundles.find(
      (item) => item.id === id && item.deployment_id === null,
    );
    if (!bundle || isBusy.current) return;
    expected.current = bundle.updated_at;
    setDraft((current) => ({
      ...current,
      id,
      name: bundle.name,
      user_ids: state.userBundles
        .filter((link) => link.bundle_id === id)
        .map((link) => link.user_id),
      device_ids: state.devices
        .filter((device) => device.bundle_id === id)
        .map((device) => device.id),
      error: "",
    }));
  };

  const openCell = (target: Cell) => {
    if (isBusy.current || isLoading || error) return;
    if (
      !containsCell(
        gridBounds(state.deployments.filter((item) => item.room_id === roomId)),
        target,
      )
    )
      return;
    close();
    setCell(target);
    const deployment = state.deployments.find(
      (item) =>
        item.room_id === roomId &&
        item.coordinate_x === target.x &&
        item.coordinate_y === target.y,
    );
    const bundle =
      deployment &&
      state.bundles.find((item) => item.deployment_id === deployment.id);
    if (deployment && bundle) {
      expected.current = bundle.updated_at;
      setEditingId(deployment.id);
      setDraft({
        id: bundle.id,
        name: bundle.name,
        deployment_id: deployment.id,
        user_ids: state.userBundles
          .filter((link) => link.bundle_id === bundle.id)
          .map((link) => link.user_id),
        device_ids: state.devices
          .filter((device) => device.bundle_id === bundle.id)
          .map((device) => device.id),
        deploymentName: deployment.name,
        deploymentType: deployment.type,
        error: "",
      });
    } else {
      setDraft({
        ...emptyDraft(),
        deploymentName: `Workspace ${target.x}, ${target.y}`,
      });
    }
  };
  const save = async () => {
    if (!cell) return;
    const now = new Date().toISOString();
    let error: string | null;
    if (editingId) {
      if (!editing) {
        notify(
          "This deployment no longer exists. Close and reopen the map cell.",
          "error",
        );
        setDraft((current) => ({
          ...current,
          error:
            "This deployment no longer exists. Close and reopen the map cell.",
        }));
        return;
      }
      error = await commit({
        type: "editPlacement",
        deployment: {
          ...editing,
          name: draft.deploymentName.trim(),
          type: draft.deploymentType,
        },
        bundle: draft,
        now,
        linkIds: Object.fromEntries(
          draft.user_ids.map((id) => [id, createId()]),
        ),
      });
    } else {
      if (!draft.id) {
        notify("Choose an undeployed bundle.", "error");
        setDraft((current) => ({
          ...current,
          error: "Choose an undeployed bundle.",
        }));
        return;
      }
      error = await commit({
        type: "place",
        bundleId: draft.id,
        deployment: {
          id: createId(),
          name: draft.deploymentName.trim(),
          type: draft.deploymentType,
          room_id: roomId,
          coordinate_x: cell.x,
          coordinate_y: cell.y,
        },
        now,
      });
    }
    if (error) {
      notify(error, "error");
      setDraft((current) => ({ ...current, error }));
      return;
    }
    notify(editingId ? "Deployment and bundle saved." : "Bundle deployed.");
    close();
  };

  const move = async (deploymentId: string, target: Cell) => {
    if (isBusy.current || isLoading || error) return;
    const source = state.deployments.find((item) => item.id === deploymentId);
    if (source?.coordinate_x === target.x && source.coordinate_y === target.y)
      return;
    const isTargetOccupied = state.deployments.some(
      (item) =>
        item.room_id === roomId &&
        item.coordinate_x === target.x &&
        item.coordinate_y === target.y,
    );
    const failure = await commit({
      type: "move",
      deploymentId,
      roomId,
      x: target.x,
      y: target.y,
      now: new Date().toISOString(),
    });
    notify(
      failure ??
        (isTargetOccupied ? "Bundle locations swapped." : "Bundle relocated."),
      failure ? "error" : "success",
    );
  };
  const remove = async () => {
    if (!editingId) return;
    const error = await commit({
      type: "removePlacement",
      deploymentId: editingId,
      now: new Date().toISOString(),
    });
    if (error) {
      notify(error, "error");
      setDraft((current) => ({ ...current, error }));
      return;
    }
    close();
    notify(
      "Bundle removed from the map. Its devices and user assignments are preserved.",
    );
  };
  return (
    <DeploymentContext.Provider
      value={{
        isLoading,
        error,
        isPending,
        reload,
        state,
        roomId,
        setRoom: (id) => {
          if (isBusy.current) return;
          close();
          setNotification(null);
          setRoomId(id);
        },
        cell,
        editing,
        draft,
        updateDraft: (values) =>
          setDraft((current) => ({ ...current, ...values })),
        openCell,
        chooseBundle,
        close,
        save,
        move,
        isModalRemoveDeploymentVisible,
        setIsModalRemoveDeploymentVisible,
        remove,
        notification,
        dismissNotification: (id) =>
          setNotification((current) => (current?.id === id ? null : current)),
        isModalUserPickerVisible,
        isModalDevicePickerVisible,
        setIsModalUserPickerVisible,
        setIsModalDevicePickerVisible,
        userQuery,
        deviceQuery,
        deviceType,
        setUserQuery,
        setDeviceQuery,
        setDeviceType,
        isModalBundlePickerVisible,
        setIsModalBundlePickerVisible,
        bundleQuery,
        setBundleQuery,
      }}
    >
      {children}
    </DeploymentContext.Provider>
  );
};
