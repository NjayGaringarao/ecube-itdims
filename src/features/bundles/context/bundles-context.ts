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
  loading: boolean;
  loadingMore: boolean;
  error: string;
  pending: boolean;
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
  deleting: boolean;
  draft: BundleDraft;
  dirty: boolean;
  linkedUsers: BundleUser[];
  linkedDevices: BundleDevice[];
  availableUsers: BundleUser[];
  availableDevices: BundleDevice[];
  deviceTypes: string[];
  choosingUser: boolean;
  choosingDevice: boolean;
  userQuery: string;
  deviceQuery: string;
  deviceType: string;
  setQuery: (value: string) => void;
  setDeleting: (value: boolean) => void;
  setChoosingUser: (value: boolean) => void;
  setChoosingDevice: (value: boolean) => void;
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
};

export const BundlesContext = createContext<BundlesContextValue | null>(null);
