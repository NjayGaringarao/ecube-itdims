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
  isLoading: boolean;
  error: string;
  isPending: boolean;
  reload: () => Promise<boolean>;
  state: DeploymentState;
  roomId: string;
  setRoom: (id: string) => void;
  cell: Cell | null;
  editing: Deployment | null;
  draft: PlacementDraft;
  updateDraft: (values: Partial<PlacementDraft>) => void;
  openCell: (cell: Cell) => void;
  chooseBundle: (id: string) => void;
  close: () => void;
  save: () => void;
  move: (deploymentId: string, cell: Cell) => void;
  isModalRemoveDeploymentVisible: boolean;
  setIsModalRemoveDeploymentVisible: (value: boolean) => void;
  remove: () => void;
  notification: DeploymentNotification | null;
  dismissNotification: (id: number) => void;
  isModalUserPickerVisible: boolean;
  isModalDevicePickerVisible: boolean;
  setIsModalUserPickerVisible: (value: boolean) => void;
  setIsModalDevicePickerVisible: (value: boolean) => void;
  userQuery: string;
  deviceQuery: string;
  deviceType: string;
  setUserQuery: (value: string) => void;
  setDeviceQuery: (value: string) => void;
  setDeviceType: (value: string) => void;
  isModalBundlePickerVisible: boolean;
  setIsModalBundlePickerVisible: (value: boolean) => void;
  bundleQuery: string;
  setBundleQuery: (value: string) => void;
};

export const DeploymentContext = createContext<DeploymentContextValue | null>(
  null,
);
