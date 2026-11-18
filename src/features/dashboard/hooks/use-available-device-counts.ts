"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAvailableDeviceCounts } from "../actions/get-available-device-counts";
import type { AvailableDeviceCount } from "../lib/types";
import type { DashboardFailure } from "../lib/contracts";

export const useAvailableDeviceCounts = (
  owner: string,
  enabled: boolean,
  onFailure: (failure: DashboardFailure) => void,
) => {
  const [state, setState] = useState<{
    owner: string;
    counts: AvailableDeviceCount[] | null;
    loading: boolean;
  }>({ owner, counts: null, loading: true });
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    if (!enabled) return;
    const request = ++sequence.current;
    setState((current) => ({
      owner,
      counts: current.owner === owner ? current.counts : null,
      loading: true,
    }));
    try {
      const result = await getAvailableDeviceCounts();
      if (request !== sequence.current) return;
      if (result.ok && result.authId !== owner) {
        setState({ owner, counts: null, loading: false });
        onFailure({
          ok: false,
          code: "role-changed",
          error: "Your signed-in account changed.",
        });
      } else if (result.ok)
        setState({ owner, counts: result.data, loading: false });
      else {
        setState((current) => ({
          owner,
          counts:
            result.code === "read" && current.owner === owner
              ? current.counts
              : null,
          loading: false,
        }));
        onFailure(result);
      }
    } catch {
      if (request !== sequence.current) return;
      setState((current) => ({ ...current, loading: false }));
      onFailure({
        ok: false,
        code: "read",
        error:
          "Unable to load inventory counts. Refocus the page to try again.",
      });
    }
  }, [owner, enabled, onFailure]);
  useEffect(() => {
    if (!enabled) return;
    const requests = sequence;
    const timer = setTimeout(() => void reload(), 0);
    return () => {
      clearTimeout(timer);
      requests.current++;
    };
  }, [reload, enabled]);
  return {
    counts: enabled && state.owner === owner ? state.counts : null,
    loading: enabled && (state.owner !== owner || state.loading),
    reload,
  };
};
