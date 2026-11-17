"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { PlaceBundleInput } from "../lib/contracts";

export const placeBundle = async (values: PlaceBundleInput) => {
  return mutateInventory("place_bundle", values);
};
