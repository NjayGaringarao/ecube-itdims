"use client";
import { createContext } from "react";
import type { MyBundle } from "../lib/types";

export type UserDashboardContextValue = {
  bundles: MyBundle[];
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
