"use client";

import { useCallback, useState } from "react";

export const useActionReason = () => {
  const [pendingAction, setPendingAction] = useState<
    ((reason: string) => void) | null
  >(null);

  const requestReason = useCallback((confirm: (reason: string) => void) => {
    setPendingAction(() => confirm);
  }, []);

  const cancelReason = useCallback(() => {
    setPendingAction(null);
  }, []);

  const confirmReason = useCallback(
    (reason: string) => {
      const current = pendingAction;
      if (!current) return;
      setPendingAction(null);
      current(reason);
    },
    [pendingAction],
  );

  return {
    isReasonDialogOpen: pendingAction !== null,
    requestReason,
    cancelReason,
    confirmReason,
  };
};
