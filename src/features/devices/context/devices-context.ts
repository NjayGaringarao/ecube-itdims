"use client";

import { createContext } from "react";
import type { Device } from "@/features/devices/lib/types";

export type DeviceDraft = Device & { error: string };
export type DevicesContextValue = {
  devices: Device[];
  filtered: Device[];
  selected: Device | null;
  selectedId: string | null;
  mode: "view" | "edit" | "create" | null;
  query: string;
  type: string;
  notice: string;
  deleting: boolean;
  draft: DeviceDraft;
  setQuery: (value: string) => void;
  setType: (value: string) => void;
  setDeleting: (value: boolean) => void;
  updateDraft: (values: Partial<DeviceDraft>) => void;
  selectDevice: (device: Device) => void;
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
