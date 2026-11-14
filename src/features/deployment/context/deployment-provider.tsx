"use client";

import { useRef, useState, type ReactNode } from "react";
import { createId } from "@/utils/create-id";
import type { User } from "@/features/users/lib/types";
import type { Device } from "@/features/devices/lib/types";
import type {
  DeploymentState,
  DeploymentAction,
} from "@/features/deployment/lib/deployment-state";
import { applyDeploymentAction } from "@/features/deployment/lib/deployment-actions";
import type { Cell } from "@/features/deployment/lib/types";
import { containsCell, gridBounds } from "@/features/deployment/lib/geometry";
import { DeploymentContext, type PlacementDraft } from "./deployment-context";

// Deployment-only preview fixtures. Other workspaces own independent records and persistence.
const initialUsers: User[] = [
  {
    id: "2024-11-0001",
    name: "Enrique Corpus",
    username: "ecorpus",
    role: "EXECUTIVE",
    status: "ACTIVE",
  },
  {
    id: "2026-07-0001",
    name: "Mathew Espejo",
    username: "mespejo",
    role: "IT",
    status: "ACTIVE",
  },
  {
    id: "2026-07-0002",
    name: "Isabella Cruz",
    username: "icruz",
    role: "AGENT",
    status: "ACTIVE",
  },
  {
    id: "2026-07-0003",
    name: "Gabriel Mendoza",
    username: "gmendoza",
    role: "AGENT",
    status: "ACTIVE",
  },
];

const initialDevices: Device[] = [
  {
    id: "M-0012",
    type: "MACHINE",
    brand: "Hailan",
    model: "X6",
    serial_no: "MEWMTCWEJ09",
    bundle_id: "1",
    condition: "GOOD",
    status: "INVENTORY",
  },
  {
    id: "K-0002",
    type: "KEYBOARD",
    brand: "Logitech",
    model: "MX Keys",
    serial_no: "LG-MX-0001",
    bundle_id: null,
    condition: "GOOD",
    status: "INVENTORY",
  },
  {
    id: "M-0023",
    type: "MOUSE",
    brand: "Logitech",
    model: "S24R350",
    serial_no: "SM-S24-0001",
    bundle_id: null,
    condition: "GOOD",
    status: "INVENTORY",
  },
  {
    id: "H-0025",
    type: "HEADSET",
    brand: "Logitech",
    model: "H390",
    serial_no: "LG-H390-0001",
    bundle_id: null,
    condition: "GOOD",
    status: "INVENTORY",
  },
  {
    id: "C-0034",
    type: "CHAIR",
    brand: "Generic",
    model: "N/A",
    serial_no: "C-7010-0001",
    bundle_id: null,
    condition: "GOOD",
    status: "INVENTORY",
  },
  {
    id: "ND-0045",
    type: "FIREWALL",
    brand: "Sophos Firewall",
    model: "N/A",
    serial_no: "ND-0045-0001",
    bundle_id: null,
    condition: "GOOD",
    status: "INVENTORY",
  },
];
const initialState: DeploymentState = {
  users: initialUsers,
  devices: initialDevices,
  rooms: [
    { id: "R-001", name: "Operations" },
    { id: "R-002", name: "Network Room" },
    { id: "R-003", name: "Training Room" },
  ],
  deployments: [
    {
      id: "D-0001",
      room_id: "R-001",
      name: "Workstation 01",
      coordinate_x: 0,
      coordinate_y: 0,
      type: "WORKSTATION",
    },
    {
      id: "D-0002",
      room_id: "R-001",
      name: "Workstation 02",
      coordinate_x: 2,
      coordinate_y: 0,
      type: "WORKSTATION",
    },
    {
      id: "D-0003",
      room_id: "R-002",
      name: "Network Rack 01",
      coordinate_x: 0,
      coordinate_y: 0,
      type: "NETWORK",
    },
  ],
  bundles: [
    {
      id: "1",
      name: "PC 1",
      deployment_id: "D-0001",
      created_at: "2026-11-01T00:00:00.000Z",
      updated_at: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "2",
      name: "PC 2",
      deployment_id: "D-0002",
      created_at: "2026-11-01T00:00:00.000Z",
      updated_at: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "3",
      name: "Network equipment",
      deployment_id: "D-0003",
      created_at: "2026-11-01T00:00:00.000Z",
      updated_at: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "4",
      name: "PC 3",
      deployment_id: null,
      created_at: "2026-11-01T00:00:00.000Z",
      updated_at: "2026-11-01T00:00:00.000Z",
    },
  ],
  userBundles: [
    {
      id: "ub-1",
      user_id: initialUsers[0].id,
      bundle_id: "1",
      created_at: "2026-11-01T00:00:00.000Z",
    },
  ],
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

export function DeploymentProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialState);
  const current = useRef(state);
  function commit(action: DeploymentAction) {
    try {
      const next = applyDeploymentAction(current.current, action);
      current.current = next;
      setState(next);
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Unable to update deployment records.";
    }
  }
  const [roomId, setRoomId] = useState(state.rooms[0]?.id ?? "");
  const [cell, setCell] = useState<Cell | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlacementDraft>(emptyDraft);
  const [notice, setNotice] = useState("");
  const [isModalRemoveDeploymentVisible, setIsModalRemoveDeploymentVisible] = useState(false);
  const [isModalUserPickerVisible, setIsModalUserPickerVisible] = useState(false);
  const [isModalDevicePickerVisible, setIsModalDevicePickerVisible] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceType, setDeviceType] = useState("all");
  const [isModalBundlePickerVisible, setIsModalBundlePickerVisible] = useState(false);
  const [bundleQuery, setBundleQuery] = useState("");
  const editing =
    state.deployments.find((item) => item.id === editingId) ?? null;
  function close() {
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
  }
  function chooseBundle(id: string) {
    const bundle = state.bundles.find(
      (item) => item.id === id && item.deployment_id === null,
    );
    if (!bundle) return;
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
  }
  function openCell(target: Cell) {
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
        deploymentName: `Workstation ${target.x}, ${target.y}`,
      });
    }
  }
  function save() {
    if (!cell) return;
    const now = new Date().toISOString();
    let error: string | null;
    if (editingId) {
      if (!editing) {
        setDraft((current) => ({
          ...current,
          error:
            "This deployment no longer exists. Close and reopen the map cell.",
        }));
        return;
      }
      error = commit({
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
        setDraft((current) => ({
          ...current,
          error: "Choose an undeployed bundle.",
        }));
        return;
      }
      error = commit({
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
      setDraft((current) => ({ ...current, error }));
      return;
    }
    setNotice(editingId ? "Deployment and bundle saved." : "Bundle deployed.");
    close();
  }
  function move(deploymentId: string, target: Cell) {
    const source = state.deployments.find((item) => item.id === deploymentId);
    if (source?.coordinate_x === target.x && source.coordinate_y === target.y)
      return;
    const isTargetOccupied = state.deployments.some(
      (item) =>
        item.room_id === roomId &&
        item.coordinate_x === target.x &&
        item.coordinate_y === target.y,
    );
    const error = commit({
      type: "move",
      deploymentId,
      roomId,
      x: target.x,
      y: target.y,
      now: new Date().toISOString(),
    });
    setNotice(
      error ??
        (isTargetOccupied ? "Bundle locations swapped." : "Bundle relocated."),
    );
  }
  function remove() {
    if (!editingId) return;
    const error = commit({
      type: "removePlacement",
      deploymentId: editingId,
      now: new Date().toISOString(),
    });
    if (error) {
      setDraft((current) => ({ ...current, error }));
      setIsModalRemoveDeploymentVisible(false);
      return;
    }
    close();
    setNotice(
      "Bundle removed from the map. Its devices and user assignments are preserved.",
    );
  }
  return (
    <DeploymentContext.Provider
      value={{
        state,
        roomId,
        setRoom: (id) => {
          close();
          setNotice("");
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
        notice,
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
}
