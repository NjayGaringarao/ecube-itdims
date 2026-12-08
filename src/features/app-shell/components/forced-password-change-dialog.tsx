"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordPattern } from "@/constants/regex";
import { defaultAccountPassword } from "@/constants/auth";
import { useActor } from "../context/use-actor";
import { savePassword } from "@/features/me/actions/save-password";
import { recoverCredentialAudit } from "@/features/me/actions/recover-credential-audit";
import { createId } from "@/utils/create-id";
import type { CredentialRecovery } from "@/features/me/lib/types";

function getPasswordPrompt(password: string, repeatPassword: string) {
  if (password.length > 4096)
    return "Password is too long. Use no more than 4096 characters.";

  if (password.length === 0)
    return "Use at least 8 characters, including a non-whitespace character, and choose a password different from the default.";

  if (password === defaultAccountPassword)
    return "Choose a password different from the default.";

  const remainingCharacters = 8 - password.length;

  const hasNonWhitespace = /\S/.test(password);

  if (remainingCharacters > 0 && !hasNonWhitespace)
    return `Add ${remainingCharacters} more characters and include a non-whitespace character.`;

  if (remainingCharacters > 0)
    return `Add ${remainingCharacters} more character${remainingCharacters === 1 ? "" : "s"}.`;

  if (!hasNonWhitespace)
    return "Include at least one non-whitespace character.";

  if (!repeatPassword)
    return "Password meets the requirements. Repeat it to confirm.";

  if (password !== repeatPassword) return "The passwords do not match yet.";

  return "Password requirements are met.";
}

export function ForcedPasswordChangeDialog() {
  const actor = useActor();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [recovery, setRecovery] = useState<CredentialRecovery | null>(null);

  const validPassword =
    password.length <= 4096 &&
    passwordPattern.test(password) &&
    password !== defaultAccountPassword &&
    password === repeatPassword;

  const passwordPrompt = getPasswordPrompt(password, repeatPassword);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !validPassword) return;
    setPending(true);
    setError("");
    const operation = createId();
    try {
      const result = await savePassword({
        password,
        repeatPassword,
        operation,
        expectedAuthId: actor.auth_id,
      });
      if (result.ok) {
        router.replace("/dashboard");
        return;
      }
      if (result.partial && result.receipt) {
        setRecovery({ operation, receipt: result.receipt });
        setPassword("");
        setRepeatPassword("");
      }
      setError(result.error);
    } catch {
      setError("Unable to confirm the password change. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const finishAudit = async () => {
    if (!recovery || pending) return;
    setPending(true);
    setError("");
    try {
      const result = await recoverCredentialAudit(recovery);
      if (result.ok) {
        router.replace("/dashboard");
        return;
      }
      setError(result.error);
    } catch {
      setError("Unable to finish confirming the change. Please retry.");
    } finally {
      setPending(false);
    }
  };

  return (
    <AppDialog
      open
      onOpenChange={() => {}}
      dismissible={false}
      title="Change your Password"
      contentClassName="p-5"
    >
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <p className="text-sm text-foreground">
          Your account is using the default password. You must change it before
          you can continue.
        </p>
        <div className="space-y-2">
          <Label htmlFor="required-new-password">New password</Label>
          <Input
            id="required-new-password"
            type="password"
            autoComplete="new-password"
            maxLength={4096}
            required
            disabled={pending || !!recovery}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="required-repeat-password">Repeat new password</Label>
          <Input
            id="required-repeat-password"
            type="password"
            autoComplete="new-password"
            maxLength={4096}
            required
            disabled={pending || !!recovery}
            value={repeatPassword}
            onChange={(event) => setRepeatPassword(event.target.value)}
          />
        </div>
        <p aria-live="polite" className="text-xs text-yellow-400">
          {passwordPrompt}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {recovery ? (
          <Button type="button" disabled={pending} onClick={finishAudit}>
            {pending ? "Finishing…" : "Finish saving password"}
          </Button>
        ) : (
          <Button type="submit" disabled={!validPassword || pending}>
            {pending ? "Saving…" : "Change password"}
          </Button>
        )}
      </form>
    </AppDialog>
  );
}
