"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";

export const deleteBundle = async (
  id: string,
  expected: string,
  reason: string,
) => {
  return mutateInventory("delete_bundle", { id, expected, reason });
};
