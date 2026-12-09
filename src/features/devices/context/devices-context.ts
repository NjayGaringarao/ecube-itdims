"use client";
import { createContext } from "react";
import type { Device, DeviceWithBundle } from "@/features/devices/lib/types";
export type DeviceDraft = Omit<
  Device,
  "brand" | "model" | "serial_no" | "remarks"
> & {
  brand: string;
  model: string;
  serial_no: string;
  remarks: string;
  error: string;
};
export type DevicesContextValue = {
  devices: Device[];
  filtered: DeviceWithBundle[];
  selected: DeviceWithBundle | null;
  selectedId: string | null;
  mode: "view" | "edit" | "create" | null;
  query: string;
  type: string;
  statusFilter: string;
  availabilityFilter: "all" | "available" | "in-use";
  setStatusFilter: (value: string) => void;
  setAvailabilityFilter: (value: "all" | "available" | "in-use") => void;
  notice: string;
  error: string;
  detailError: string;
  saveError: string;
  fields: Partial<Record<keyof Device, string>>;
  isLoading: boolean;
  isLoadingMore: boolean;
  isDetailLoading: boolean;
  isPending: boolean;
  isRecoveryRequired: boolean;
  isMoreAvailable: boolean;
  reload: () => void;
  loadMore: () => void;
  refreshDetail: () => void;
  isDeleting: boolean;
  draft: DeviceDraft;
  selectedIdFromUrl: string | null;
  setQuery: (value: string) => void;
  setType: (value: string) => void;
  setIsDeleting: (value: boolean) => void;
  updateDraft: (values: Partial<DeviceDraft>) => void;
  selectDevice: (device: Device) => void;
  selectDeviceById: (id: string) => void;
  openCreate: () => void;
  openEdit: () => void;
  close: () => void;
  cancelForm: () => void;
  clearFilters: () => void;
  requestDelete: () => void;
  deleteDevice: () => void;
  save: (device: Device) => void;
};
export const DevicesContext = createContext<DevicesContextValue | null>(null);
