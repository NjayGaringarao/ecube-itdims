"use client";
import type { DeploymentState } from "@/features/deployment/lib/deployment-state";
import { createContext } from "react";
import type { BundleDraft } from "@/features/bundles/lib/types";
import type {
  Cell,
  Deployment,
  DeploymentType,
} from "@/features/deployment/lib/types";
export type PlacementDraft = BundleDraft & {
  deploymentName: string;
  deploymentType: DeploymentType;
};
export type DeploymentNotification = {
  id: number;
  message: string;
  variant: "success" | "error";
};
export type DeploymentContextValue = {
  isBusy: boolean;
  isPending: boolean;
  mapError: string;
  reloadDeploymentMap: () => void;
  deploymentData: DeploymentState;
  selectedRoomId: string;
  selectRoom: (id: string) => void;
  selectedCell: Cell | null;
  selectedDeployment: Deployment | null;
  placementDraft: PlacementDraft;
  updatePlacementDraft: (values: Partial<PlacementDraft>) => void;
  openDeploymentCellEditor: (cell: Cell) => void;
  selectBundleForPlacement: (id: string) => void;
  closeDeploymentEditor: () => void;
  saveDeploymentChanges: () => void;
  moveDeploymentPlacement: (deploymentId: string, cell: Cell) => void;
  removeDeploymentPlacement: () => void;
  isReasonDialogOpen: boolean;
  cancelReason: () => void;
  confirmReason: (reason: string) => void;
  deploymentNotification: DeploymentNotification | null;
  dismissDeploymentNotification: (id: number) => void;
  isUserPickerOpen: boolean;
  isDevicePickerOpen: boolean;
  setIsUserPickerOpen: (value: boolean) => void;
  setIsDevicePickerOpen: (value: boolean) => void;
  userPickerSearchQuery: string;
  devicePickerSearchQuery: string;
  devicePickerTypeFilter: string;
  setUserPickerSearchQuery: (value: string) => void;
  setDevicePickerSearchQuery: (value: string) => void;
  setDevicePickerTypeFilter: (value: string) => void;
  isBundlePickerOpen: boolean;
  setIsBundlePickerOpen: (value: boolean) => void;
  bundlePickerSearchQuery: string;
  setBundlePickerSearchQuery: (value: string) => void;
};

export const DeploymentContext = createContext<DeploymentContextValue | null>(
  null,
);
