import type { BundleDraft } from "@/features/bundles/lib/types";
import type { DeploymentType } from "./types";

export type BundleRevision = {
  id: string;
  expected: string | null;
  reason: string;
};

export type PlaceBundleInput = BundleRevision & {
  room_id: string;
  x: number;
  y: number;
  deploymentName: string;
  deploymentType: DeploymentType;
};

export type EditPlacementInput = Omit<BundleDraft, "error"> &
  BundleRevision & {
    deploymentName: string;
    deploymentType: DeploymentType;
  };

export type MoveDeploymentInput = BundleRevision & {
  deployment_id: string | null;
  room_id: string;
  x: number;
  y: number;
};

export type SwapDeploymentsInput = BundleRevision & {
  other_id: string;
  other_expected: string;
};
