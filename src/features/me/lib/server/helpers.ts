import "server-only";
import { revalidatePath } from "next/cache";
import { getActor } from "@/features/app-shell/lib/actor";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthReceipt, verifyAuthReceipt } from "./auth-receipt";
import type { Actor } from "@/features/app-shell/lib/actor";

export const self = async () => getActor();

export const meError = (error: { code?: string }) => {
  if (["40001", "40P01"].includes(error.code ?? ""))
    return "Your profile changed or another account change is pending. Reload and review before retrying.";

  if (error.code === "42501")
    return "Sign in with an active account to continue.";

  if (["22023", "22P02", "23514"].includes(error.code ?? ""))
    return "Invalid or expired picture/profile details. Review the fields and select the image again.";

  return "The result could not be confirmed. Reload before another attempt.";
};

export const refreshMe = () => {
  revalidatePath("/me");
  revalidatePath("/users");
  revalidatePath("/", "layout");
};

export const authReceipt = (actor: Actor, operation: string) => {
  return createAuthReceipt(
    actor.auth_id,
    operation,
    process.env.SUPABASE_SECRET_KEY!,
  );
};

export const validReceipt = (
  actor: Actor,
  operation: string,
  receipt: string,
) => {
  return verifyAuthReceipt(
    actor.auth_id,
    operation,
    receipt,
    process.env.SUPABASE_SECRET_KEY!,
  );
};

export const finishCredentials = async (actor: Actor, operation: string) => {
  const receipt = authReceipt(actor, operation);

  try {
    const { error } = await createAdminClient().rpc("finish_me_credentials", {
      p_actor: actor.id,
      p_auth: actor.auth_id,
      p_operation: operation,
      p_state: "complete",
    });

  if (!error) return null;
  } catch {
    /* The signed proof permits audit-only recovery after a confirmed Auth response. */
  }

  return {
    receipt,
    error:
      "Your change was applied, but its confirmation could not be saved. Choose Finish saving to retry the confirmation.",
  };
};
