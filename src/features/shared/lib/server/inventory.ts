import "server-only";
import { revalidatePath } from "next/cache";
import { getActor } from "@/features/app-shell/lib/actor";
import { canManage } from "@/features/app-shell/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import type { DeploymentState } from "@/features/deployment/lib/deployment-state";
import {
  auditReasonMaxLength,
  normalizeAuditReason,
} from "@/features/shared/lib/audit-reason";
export const inventoryManager = async () => {
  const actor = await getActor();
  return actor && canManage(actor.role) ? actor : null;
};
export type InventoryQuery = {
  query: string;
  filter: "all" | "deployed" | "undeployed";
  after?: string;
  selected?: string;
};
export const readInventory = async (
  query?: InventoryQuery,
): Promise<
  | {
      ok: true;
      state: DeploymentState;
      pageIds: string[];
    }
  | {
      ok: false;
      error: string;
    }
> => {
  const actor = await inventoryManager();
  if (!actor) return { ok: false, error: "Management access required." };
  if (
    query &&
    (typeof query.query !== "string" ||
      query.query.length > 120 ||
      !["all", "deployed", "undeployed"].includes(query.filter))
  )
    return { ok: false, error: "Invalid filters." };
  const { data, error } = await createAdminClient().rpc("bundle_workspace", {
    p_actor: actor.id,
    p_query: query?.query,
    p_filter: query?.filter,
    p_after: query?.after,
    p_selected: query?.selected,
    p_limit: query ? 26 : undefined,
  });
  if (error || !data)
    return { ok: false, error: "Unable to load inventory. Please retry." };
  return {
    ok: true,
    state: data as unknown as DeploymentState,
    pageIds: (
      data as unknown as {
        pageIds: string[];
      }
    ).pageIds,
  };
};
type Mutation =
  | "save_bundle"
  | "place_bundle"
  | "edit_placement"
  | "move_deployment"
  | "swap_deployments"
  | "remove_bundle_deployment"
  | "delete_bundle";
export type InventoryResult =
  | {
      ok: true;
      id: string;
    }
  | {
      ok: false;
      error: string;
      uncertain?: boolean;
    };
export const mutateInventory = async (
  operation: Mutation,
  values: Json,
): Promise<InventoryResult> => {
  const actor = await inventoryManager();
  if (!actor) return { ok: false, error: "Management access required." };
  const record =
    values && typeof values === "object" && !Array.isArray(values)
      ? values
      : null;
  const reason = normalizeAuditReason(record?.reason);
  if (!record || !reason)
    return {
      ok: false,
      error: `Enter a reason of 1 to ${auditReasonMaxLength} characters.`,
    };

  const { data, error } = await createAdminClient().rpc(
    "mutate_bundle_with_reason",
    {
      p_actor: actor.id,
      p_operation: operation,
      p_values: { ...record, reason },
    },
  );
  if (error) {
    if (operation === "delete_bundle" && error.code === "23503" && error.message?.includes("device_borrow_"))
      return { ok: false, error: "This bundle has active borrows and cannot be deleted." };
    if (error.code === "23514" && error.message?.startsWith("Return this device"))
      return { ok: false, error: "Return borrowed devices before changing their official assignments." };
    if (error.code === "23505")
      return {
        ok: false,
        error:
          "This name or map cell is already taken. Refresh and choose another.",
      };
    if (["40001", "40P01", "P0002", "23503"].includes(error.code))
      return {
        ok: false,
        error:
          "Records changed or an assignment is unavailable. Refresh and review before retrying.",
      };
    if (error.code === "42501")
      return { ok: false, error: "Management access required." };
    if (["22023", "22P02", "23514", "23502"].includes(error.code))
      return {
        ok: false,
        error: "Invalid details. Check the fields and retry.",
      };
    return {
      ok: false,
      error: "The result could not be confirmed. Refresh before retrying.",
      uncertain: true,
    };
  }
  for (const path of ["/bundles", "/deployment", "/devices"])
    revalidatePath(path);
  return { ok: true, id: data };
};
