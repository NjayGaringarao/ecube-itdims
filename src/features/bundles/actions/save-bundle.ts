"use server";
import { mutateInventory } from "@/features/shared/lib/server/inventory";
import type { BundleDraft } from "../lib/types";

export const saveBundle = async (
  values: BundleDraft,
  expected: string | null,
  reason: string,
) => {
  if (
    !values ||
    typeof values.name !== "string" ||
    !values.name.trim() ||
    values.name.length > 120 ||
    !Array.isArray(values.user_ids) ||
    !Array.isArray(values.device_ids)
  ) {
    return { ok: false as const, error: "Enter valid bundle details." };
  }

  return mutateInventory("save_bundle", {
    id: expected ? values.id : null,
    expected,
    name: values.name,
    deployment_id: values.deployment_id,
    user_ids: values.user_ids,
    device_ids: values.device_ids,
    reason,
  });
};
