"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { BundleRevision } from "../lib/contracts";

export const removePlacement = async (values: BundleRevision) => {
  return mutateInventory("remove_bundle_deployment", values);
};
