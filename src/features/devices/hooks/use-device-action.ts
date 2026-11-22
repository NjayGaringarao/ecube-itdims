"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import type { DeviceResult } from "../lib/contracts";

// Shared React action lifecycle; save/delete hooks supply their own operation.
export const useDeviceAction = <Payload>(
  execute: (payload: Payload) => Promise<DeviceResult>,
  onSuccess: (
    result: Extract<DeviceResult, { ok: true }>,
    payload: Payload,
  ) => void,
) => {
  const isInFlight = useRef(false);
  const [isDismissed, setIsDismissed] = useState(true);
  const [result, dispatch, isPending] = useActionState<
    DeviceResult | null,
    Payload
  >(async (_previous, payload) => {
    try {
      const result = await execute(payload);
      if (result.ok) onSuccess(result, payload);
      return result;
    } catch {
      return {
        ok: false,
        code: "uncertain",
        error:
          "The result could not be confirmed. Reload the device and list before retrying.",
      };
    } finally {
      isInFlight.current = false;
    }
  }, null);
  const error = !isDismissed && !isPending && result && !result.ok ? result : null;
  const isRecoveryRequired =
    error?.code === "uncertain" || error?.code === "stale";
  const isBusy = () => isInFlight.current || isPending;
  const submit = (payload: Payload) => {
    if (isBusy() || isRecoveryRequired) return;
    // Block repeated calls in the same event before React commits pending state.
    isInFlight.current = true;
    setIsDismissed(false);
    startTransition(() => dispatch(payload));
  };
  const reset = () => {
    if (!isBusy()) setIsDismissed(true);
  };

  return { submit, reset, isPending, isBusy, error, isRecoveryRequired };
};
