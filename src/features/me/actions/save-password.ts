"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { passwordPattern, uuidPattern } from "@/constants/regex";
import {
  self,
  meError,
  refreshMe,
  finishCredentials,
} from "../lib/server/helpers";
import type { MeResult } from "../lib/types";

export const savePassword = async (input: {
  password: string;
  repeatPassword: string;
  operation: string;
  expectedAuthId: string;
}): Promise<MeResult<null>> => {
  const actor = await self();

  if (!actor)
    return { ok: false, error: "Sign in with an active account to continue." };

  if (input?.expectedAuthId !== actor.auth_id)
    return {
      ok: false,
      reloadRequired: true,
      error:
        "The signed-in account changed. Reload this page before continuing.",
    };

  if (
    !input ||
    Object.keys(input).some(
      (key) =>
        !["password", "repeatPassword", "operation", "expectedAuthId"].includes(
          key,
        ),
    ) ||
    typeof input.password !== "string" ||
    input.password.length > 4096 ||
    !passwordPattern.test(input.password) ||
    input.password !== input.repeatPassword ||
    !uuidPattern.test(input.operation)
  )
    return {
      ok: false,
      error:
        "Use matching passwords of at least 8 characters, including a non-whitespace character.",
    };

  const admin = createAdminClient();

  const begun = await admin.rpc("begin_me_credentials", {
    p_actor: actor.id,
    p_auth: actor.auth_id,
    p_operation: input.operation,
    p_kind: "password",
  });

  if (begun.error) return { ok: false, error: meError(begun.error) };
  if (begun.data === "complete") return { ok: true, data: null };
  if (begun.data !== "new")
    return {
      ok: false,
      error:
        "The previous password result is uncertain. Sign in again to verify it before another change.",
    };

  const client = await createClient();

  const changed = await client.auth.updateUser({ password: input.password });
  if (changed.error) {
    await admin.rpc("finish_me_credentials", {
      p_actor: actor.id,
      p_auth: actor.auth_id,
      p_operation: input.operation,
      p_state:
        changed.error.status &&
        changed.error.status >= 400 &&
        changed.error.status < 500
          ? "failed"
          : "uncertain",
    });
    return {
      ok: false,
      error:
        "The password change failed or could not be confirmed. Sign in again to verify it before trying another change.",
    };
  }

  const audit = await finishCredentials(actor, input.operation);

  refreshMe();

  if (audit)
    return {
      ok: false,
      partial: true,
      error: audit.error,
      receipt: audit.receipt,
    };

  return { ok: true, data: null };
};
