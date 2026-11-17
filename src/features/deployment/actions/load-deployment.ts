"use server";
import { readInventory } from "@/features/shared/lib/server/inventory";

export const loadDeployment = async () => {
  return readInventory();
};
