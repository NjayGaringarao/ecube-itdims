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
  const inFlight = useRef(false);
  const [dismissed, setDismissed] = useState(true);
  const [result, dispatch, pending] = useActionState<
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
      inFlight.current = false;
    }
  }, null);
  const error = !dismissed && !pending && result && !result.ok ? result : null;
  const recoveryRequired =
    error?.code === "uncertain" || error?.code === "stale";
  const isBusy = () => inFlight.current || pending;
  const submit = (payload: Payload) => {
    if (isBusy() || recoveryRequired) return;
    // Block repeated calls in the same event before React commits pending state.
    inFlight.current = true;
    setDismissed(false);
    startTransition(() => dispatch(payload));
  };
  const reset = () => {
    if (!isBusy()) setDismissed(true);
  };

  return { submit, reset, pending, isBusy, error, recoveryRequired };
};
