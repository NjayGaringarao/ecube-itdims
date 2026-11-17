"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { SwapDeploymentsInput } from "../lib/contracts";

export const swapDeployments = async (values: SwapDeploymentsInput) => {
  return mutateInventory("swap_deployments", values);
};
