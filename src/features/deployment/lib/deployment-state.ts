import type { DeviceBorrowSummary } from "@/features/shared/lib/device-borrow";
import type { UserProfileRecord } from "@/features/users/lib/types";
import type { Device } from "@/features/devices/lib/types";
import type { Bundle, UserBundle } from "@/features/bundles/lib/types";
import type { Room, Deployment } from "@/features/deployment/lib/types";

export type DeploymentState = { users: UserProfileRecord[]; devices: (Device & { active_borrow?: DeviceBorrowSummary | null })[]; bundles: Bundle[]; userBundles: UserBundle[]; rooms: Room[]; deployments: Deployment[] };
export type BundleInput = { id: string; name: string; deployment_id: string | null; user_ids: string[]; device_ids: string[] };
export type DeploymentAction =
  | { type: "saveBundle"; bundle: BundleInput; now: string; linkIds: Record<string, string> }
  | { type: "place"; bundleId: string; deployment: Deployment; now: string }
  | { type: "move"; deploymentId: string; roomId: string; x: number; y: number; now: string }
  | { type: "removePlacement"; deploymentId: string; now: string }
  | { type: "editPlacement"; deployment: Deployment; bundle: BundleInput; now: string; linkIds: Record<string, string> };
