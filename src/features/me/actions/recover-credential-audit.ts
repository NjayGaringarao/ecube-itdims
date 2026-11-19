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

  const { error } = await createAdminClient().rpc("finish_me_credentials", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_operation: input.operation,
    p_state: "complete",
  });

  return error
    ? {
        ok: false,
        error:
          "Unable to finish saving the confirmation. Your account change remains applied.",
      }
    : { ok: true, data: null };
};
