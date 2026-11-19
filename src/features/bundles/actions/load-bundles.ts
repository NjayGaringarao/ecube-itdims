"use server";
import {
  readInventory,
  type InventoryQuery,
} from "@/features/shared/lib/server/inventory";

export const loadBundles = async (query: InventoryQuery) => {
  return readInventory(query);
};
