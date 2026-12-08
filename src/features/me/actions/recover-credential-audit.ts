"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { uuidPattern } from "@/constants/regex";
import { self, validReceipt } from "../lib/server/helpers";
import type { MeResult, CredentialRecovery } from "../lib/types";

export const recoverCredentialAudit = async (
  input: CredentialRecovery,
): Promise<MeResult<null>> => {
  const actor = await self();

  if (
    !actor ||
    !input ||
    typeof input.receipt !== "string" ||
    !uuidPattern.test(input.operation) ||
    !validReceipt(actor, input.operation, input.receipt)
  )
    return {
      ok: false,
      error:
        "The save confirmation is invalid or expired. Reload your account details before continuing.",
    };

  const admin = createAdminClient();
  const { error } = await admin.rpc("finish_me_credentials", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_operation: input.operation,
    p_state: "complete",
  });

  if (error)
    return {
      ok: false,
      error:
        "Unable to finish saving the confirmation. Your account change remains applied.",
    };

  if (actor.mustChangePassword) {
    const current = await admin.auth.admin.getUserById(actor.auth_id);
    if (current.error)
      return {
        ok: false,
        error:
          "The audit was saved, but the required-change marker could not be cleared. Stay signed in and retry.",
      };
    const cleared = await admin.auth.admin.updateUserById(actor.auth_id, {
      app_metadata: {
        ...current.data.user.app_metadata,
        must_change_password: false,
      },
    });
    if (cleared.error)
      return {
        ok: false,
        error:
          "The audit was saved, but the required-change marker could not be cleared. Stay signed in and retry.",
      };
  }

  return { ok: true, data: null };
};
