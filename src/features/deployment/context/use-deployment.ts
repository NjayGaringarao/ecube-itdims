"use client";
import { useContext } from "react";
import { DeploymentContext } from "./deployment-context";
export function useDeployment() {
  const value = useContext(DeploymentContext);
  if (!value)
    throw new Error("useDeployment must be used within DeploymentProvider.");
  return value;
}
