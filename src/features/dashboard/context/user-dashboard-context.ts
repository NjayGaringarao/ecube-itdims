"use client";
import { createContext } from "react";
import type { DashboardDevice, MyBundle } from "../lib/types";

export type DashboardDeviceSelection = {
  device: DashboardDevice;
  borrowLabel?: string;
};

export type UserDashboardContextValue = {
  bundles: MyBundle[];
  selectedDevice: DashboardDeviceSelection | null;
  selectDeviceForDetails: (
    device: DashboardDevice,
    borrowLabel?: string,
  ) => void;
  closeDeviceDetails: () => void;
  isLoading: boolean;
  isLoadingMore: boolean;
  isFailed: boolean;
  isMoreAvailable: boolean;
  loadMore: () => void;
  notification: { id: number; message: string } | null;
  dismissNotification: (id: number) => void;
};
export const UserDashboardContext =
  createContext<UserDashboardContextValue | null>(null);
