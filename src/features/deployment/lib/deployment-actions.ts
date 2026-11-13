import { deploymentTypes } from "@/features/deployment/constant/deployment";
import { containsCell, gridBounds } from "@/features/deployment/lib/geometry";
import type { DeploymentState, DeploymentAction, BundleInput } from "./deployment-state";
import type { Deployment } from "@/features/deployment/lib/types";

function ensure(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function validateLocation(state: DeploymentState, deployment: Deployment) {
  ensure(state.rooms.some((room) => room.id === deployment.room_id), "Select a valid room.");
  ensure(deployment.name.trim(), "Enter a deployment name.");
  ensure(deploymentTypes.includes(deployment.type), "Select a valid deployment type.");
  ensure(Number.isSafeInteger(deployment.coordinate_x) && Number.isSafeInteger(deployment.coordinate_y), "Coordinates must be safe integers.");
}
function saveBundle(state: DeploymentState, values: BundleInput, now: string, linkIds: Record<string, string>): DeploymentState {
  const existing = state.bundles.find((bundle) => bundle.id === values.id);
  ensure(values.id.trim() && values.name.trim(), "Enter a bundle name.");
  ensure(!state.bundles.some((bundle) => bundle.id !== values.id && bundle.name.toLowerCase() === values.name.trim().toLowerCase()), "This bundle name is already taken.");
  ensure(values.deployment_id === null || values.deployment_id === existing?.deployment_id, "Use the deployment map to place or relocate bundles.");
  ensure(values.user_ids.every((id) => state.users.some((user) => user.id === id)), "One of the selected users is no longer available.");
  ensure(values.device_ids.every((id) => state.devices.some((device) => device.id === id && (device.bundle_id === null || device.bundle_id === values.id))), "A selected device is no longer available for this bundle.");
  const record = { id: values.id, name: values.name.trim(), deployment_id: values.deployment_id, created_at: existing?.created_at ?? now, updated_at: now };
  const removedDeployment = existing?.deployment_id && values.deployment_id === null ? existing.deployment_id : null;
  return {
    ...state,
    bundles: existing ? state.bundles.map((bundle) => bundle.id === values.id ? record : bundle) : [record, ...state.bundles],
    devices: state.devices.map((device) => values.device_ids.includes(device.id) ? { ...device, bundle_id: values.id } : device.bundle_id === values.id ? { ...device, bundle_id: null } : device),
    userBundles: [...state.userBundles.filter((link) => link.bundle_id !== values.id), ...Array.from(new Set(values.user_ids)).map((userId) => {
      const previous = state.userBundles.find((link) => link.bundle_id === values.id && link.user_id === userId);
      return previous ?? { id: linkIds[userId], user_id: userId, bundle_id: values.id, created_at: now };
    })],
    deployments: state.deployments.filter((deployment) => deployment.id !== removedDeployment),
  };
}

// Each action validates first and returns one immutable snapshot: failed operations never partially commit.
export function applyDeploymentAction(state: DeploymentState, action: DeploymentAction): DeploymentState {
  switch (action.type) {
    case "saveBundle": return saveBundle(state, action.bundle, action.now, action.linkIds);
    case "place": {
      validateLocation(state, action.deployment);
      const bundle = state.bundles.find((item) => item.id === action.bundleId);
      ensure(bundle && bundle.deployment_id === null, "This bundle is already deployed or no longer exists.");
      ensure(!state.deployments.some((item) => item.id === action.deployment.id), "Deployment ID is already taken.");
      const roomPlacements = state.deployments.filter((item) => item.room_id === action.deployment.room_id);
      ensure(containsCell(gridBounds(roomPlacements), { x: action.deployment.coordinate_x, y: action.deployment.coordinate_y }), "Select a cell inside the current map.");
      ensure(!roomPlacements.some((item) => item.coordinate_x === action.deployment.coordinate_x && item.coordinate_y === action.deployment.coordinate_y), "This cell is already occupied.");
      return { ...state, deployments: [...state.deployments, action.deployment], bundles: state.bundles.map((item) => item.id === bundle.id ? { ...item, deployment_id: action.deployment.id, updated_at: action.now } : item) };
    }
    case "move": {
      const source = state.deployments.find((item) => item.id === action.deploymentId);
      ensure(source && source.room_id === action.roomId, "The source deployment is no longer in this room.");
      ensure(containsCell(gridBounds(state.deployments.filter((item) => item.room_id === action.roomId)), { x: action.x, y: action.y }), "Drop inside the map.");
      const sourceBundle = state.bundles.find((item) => item.deployment_id === source.id);
      ensure(sourceBundle, "The source bundle is no longer deployed.");
      const target = state.deployments.find((item) => item.room_id === action.roomId && item.coordinate_x === action.x && item.coordinate_y === action.y);
      if (target?.id === source.id) return state;
      if (target) {
        const targetBundle = state.bundles.find((item) => item.deployment_id === target.id);
        ensure(targetBundle, "The target bundle is no longer deployed.");
        return { ...state, bundles: state.bundles.map((item) => item.id === sourceBundle.id ? { ...item, deployment_id: target.id, updated_at: action.now } : item.id === targetBundle.id ? { ...item, deployment_id: source.id, updated_at: action.now } : item) };
      }
      return { ...state, deployments: state.deployments.map((item) => item.id === source.id ? { ...item, coordinate_x: action.x, coordinate_y: action.y } : item), bundles: state.bundles.map((item) => item.id === sourceBundle.id ? { ...item, updated_at: action.now } : item) };
    }
    case "removePlacement": {
      ensure(state.deployments.some((item) => item.id === action.deploymentId), "Deployment no longer exists.");
      return { ...state, deployments: state.deployments.filter((item) => item.id !== action.deploymentId), bundles: state.bundles.map((item) => item.deployment_id === action.deploymentId ? { ...item, deployment_id: null, updated_at: action.now } : item) };
    }
    case "editPlacement": {
      const existing = state.deployments.find((item) => item.id === action.deployment.id);
      ensure(existing && action.bundle.deployment_id === existing.id && state.bundles.some((item) => item.id === action.bundle.id && item.deployment_id === existing.id), "This placement has changed. Close and reopen its details.");
      validateLocation(state, action.deployment);
      ensure(existing.room_id === action.deployment.room_id && existing.coordinate_x === action.deployment.coordinate_x && existing.coordinate_y === action.deployment.coordinate_y, "Use the map to move this placement.");
      const saved = saveBundle(state, action.bundle, action.now, action.linkIds);
      return { ...saved, deployments: saved.deployments.map((item) => item.id === existing.id ? action.deployment : item) };
    }
  }
}
