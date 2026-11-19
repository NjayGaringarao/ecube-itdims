"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { MoveDeploymentInput } from "../lib/contracts";

export const moveDeployment = async (values: MoveDeploymentInput) => {
  return mutateInventory("move_deployment", values);
};
