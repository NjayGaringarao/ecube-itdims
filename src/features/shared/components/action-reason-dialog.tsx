"use client";

import { useState, type FormEvent } from "react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  auditReasonMaxLength,
  normalizeAuditReason,
} from "../lib/audit-reason";

type ActionReasonDialogProps = {
  open: boolean;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
};

export const ActionReasonDialog = ({
  open,
  isPending,
  onCancel,
  onConfirm,
}: ActionReasonDialogProps) =>
  open ? (
    <OpenActionReasonDialog
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  ) : null;

const OpenActionReasonDialog = ({
  isPending,
  onCancel,
  onConfirm,
}: Omit<ActionReasonDialogProps, "open">) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeAuditReason(reason);
    if (!normalized) {
      setError("Enter a reason of 1 to 1,000 characters.");
      return;
    }
    onConfirm(normalized);
  };

  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) onCancel();
      }}
      title="Reason for change"
      contentClassName="w-full flex flex-col gap-4 max-w-md p-4"
    >
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-sm text-foreground">
          Enter a reason for this change. It will be recorded in System Logs.
        </p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="audit-reason">Reason (required)</Label>
          <Textarea
            id="audit-reason"
            autoFocus
            required
            maxLength={auditReasonMaxLength}
            value={reason}
            aria-invalid={!!error}
            aria-describedby="audit-reason-help"
            onChange={(event) => {
              setReason(event.target.value);
              setError("");
            }}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p
            id="audit-reason-help"
            className="text-xs text-muted-foreground self-end"
          >
            {reason.length}/{auditReasonMaxLength}
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            Continue
          </Button>
        </div>
      </form>
    </AppDialog>
  );
};
