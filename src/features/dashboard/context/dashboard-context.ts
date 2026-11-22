"use client";

import { createContext } from "react";
import type { DeviceType } from "@/features/devices/lib/types";
import type { DashboardDevice, AvailableDeviceCount } from "../lib/types";

export type DashboardContextValue = {
  counts: AvailableDeviceCount[] | null;
  isCountsLoading: boolean;
  selectedType: DeviceType | null;
  selectedDevices: DashboardDevice[];
  deviceSearch: string;
  setDeviceSearch: (value: string) => void;
  isDevicesLoading: boolean;
  isDevicesLoadingMore: boolean;
  isDevicesFailed: boolean;
  isMoreDevicesAvailable: boolean;
  loadMoreDevices: () => void;
  selectType: (type: DeviceType) => void;
  close: () => void;
  restoreFocus: () => void;
  notification: { id: number; message: string } | null;
  dismissNotification: (id: number) => void;
};
export const DashboardContext = createContext<DashboardContextValue | null>(
  null,
);
