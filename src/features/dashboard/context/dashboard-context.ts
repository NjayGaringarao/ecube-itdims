"use client";

import { createContext } from "react";
import type { Device, DeviceType } from "@/features/devices/lib/types";

export type DashboardContextValue = {
  counts: { type: DeviceType; count: number }[];
  selectedType: DeviceType | null;
  selectedDevices: Device[];
  deviceSearch: string;
  setDeviceSearch: (value: string) => void;
  filteredDevices: Device[];
  selectType: (type: DeviceType) => void;
  close: () => void;
  restoreFocus: () => void;
};
export const DashboardContext = createContext<DashboardContextValue | null>(null);
