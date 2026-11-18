"use client";
import { useContext } from "react";
import { UserDashboardContext } from "./user-dashboard-context";

export const useUserDashboard = () => {
  const context = useContext(UserDashboardContext);
  if (!context)
    throw new Error(
      "useUserDashboard must be used within UserDashboardProvider.",
    );
  return context;
};
