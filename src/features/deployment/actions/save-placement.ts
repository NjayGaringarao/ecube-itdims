"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { EditPlacementInput } from "../lib/contracts";

export const savePlacement = async (values: EditPlacementInput) => {
  return mutateInventory("edit_placement", values);
};
