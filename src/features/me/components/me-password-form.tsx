"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "../context/use-me";
export const MePasswordForm = () => {
  const {
    draft,
    updateDraft,
    isPasswordDirty,
    isPasswordValid,
    isPending,
    isLoading,
    isReady,
    passwordRecovery,
    recoverAudit,
    resetPassword,
    savePassword,
  } = useMe();
  return (
    <form
      aria-label="Password"
      className="flex flex-col gap-4 border-t border-border pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        savePassword();
      }}
      onReset={resetPassword}
    >
      <fieldset
        disabled={isPending || isLoading || !isReady}
        className="contents"
      >
        <h2 className="text-lg font-semibold">Change password</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="me-password">New password</Label>
            <Input
              id="me-password"
              type="password"
              maxLength={4096}
              autoComplete="new-password"
              value={draft.password}
              aria-describedby="me-password-hint"
              onChange={(event) =>
                updateDraft({ password: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="me-repeat-password">Repeat password</Label>
            <Input
              id="me-repeat-password"
              type="password"
              maxLength={4096}
              autoComplete="new-password"
              value={draft.repeatPassword}
              aria-describedby="me-password-hint"
              onChange={(event) =>
                updateDraft({ repeatPassword: event.target.value })
              }
            />
          </div>
        </div>
        <p id="me-password-hint" className="text-xs text-muted-foreground">
          Use at least 8 characters, including a non-whitespace character. Both
          passwords must match.
        </p>
        {isPasswordDirty && (
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="reset" variant="outline">
              Reset
            </Button>
            <Button
              type="submit"
              disabled={!isPasswordValid || isPending || !!passwordRecovery}
            >
              Save
            </Button>
          </div>
        )}
      </fieldset>
      {passwordRecovery && (
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => void recoverAudit("password")}
        >
          Finish saving password
        </Button>
      )}
    </form>
  );
};
