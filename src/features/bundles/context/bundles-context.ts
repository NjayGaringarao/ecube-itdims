"use client";
import { createContext } from "react";
import type {
  Bundle,
  BundleWithRelations,
  BundleUser,
  BundleDevice,
  BundleDraft,
  BundleDeployment,
} from "@/features/bundles/lib/types";

export type BundlesContextValue = {
  next: string | null;
  loadMore: () => void;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string;
  isPending: boolean;
  isStickerQueuePending: boolean;
  isStickerSelectionMode: boolean;
  stickerSelectedBundleIds: string[];
  stickerQueueMessage: string;
  reload: () => Promise<boolean>;
  bundles: Bundle[];
  deployments: BundleDeployment[];
  filtered: BundleWithRelations[];
  selected: BundleWithRelations | null;
  selectedId: string | null;
  mode: "view" | "edit" | "create" | null;
  query: string;
  deploymentFilter: "all" | "deployed" | "undeployed";
  setDeploymentFilter: (value: "all" | "deployed" | "undeployed") => void;
  notice: string;
  isDeleting: boolean;
  draft: BundleDraft;
  isDirty: boolean;
  linkedUsers: BundleUser[];
  linkedDevices: BundleDevice[];
  availableUsers: BundleUser[];
  availableDevices: BundleDevice[];
  deviceTypes: string[];
  isChoosingUser: boolean;
  isChoosingDevice: boolean;
  userQuery: string;
  deviceQuery: string;
  deviceType: string;
  setQuery: (value: string) => void;
  setIsDeleting: (value: boolean) => void;
  setIsChoosingUser: (value: boolean) => void;
  setIsChoosingDevice: (value: boolean) => void;
  setUserQuery: (value: string) => void;
  setDeviceQuery: (value: string) => void;
  setDeviceType: (value: string) => void;
  setName: (value: string) => void;
  setDeployment: (value: string | null) => void;
  selectBundle: (bundle: BundleWithRelations) => void;
  addUser: (user: BundleUser) => void;
  removeUser: (id: string) => void;
  addDevice: (device: BundleDevice) => void;
  removeDevice: (id: string) => void;
  openCreate: () => void;
  openEdit: () => void;
  openUserPicker: () => void;
  openDevicePicker: () => void;
  clearSearch: () => void;
  requestDelete: () => void;
  cancelForm: () => void;
  close: () => void;
  save: () => void;
  deleteBundle: () => void;
  startStickerBundleSelection: (bundleId?: string) => void;
  toggleStickerBundleSelection: (bundleId: string) => void;
  selectLoadedBundlesForStickers: () => void;
  cancelStickerSelection: () => void;
  addSelectedBundlesToStickerQueue: () => void;
};

export const BundlesContext = createContext<BundlesContextValue | null>(null);
