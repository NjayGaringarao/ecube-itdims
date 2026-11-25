"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSystemLog } from "../actions/get-system-log";
import type { SystemLog } from "../lib/types";
import type { SystemLogsFailure } from "../lib/contracts";

type DetailState = { key: string; log: SystemLog | null; isLoading: boolean };

export const useSystemLogDetail = (
  id: string | null,
  owner: string,
  onFailure: (failure: SystemLogsFailure) => void,
  onUnavailable: () => void,
) => {
  const key = JSON.stringify([owner, id]);
  const [detail, setDetail] = useState<DetailState>({
    key,
    log: null,
    isLoading: false,
  });
  // Retain the last verified record during a same-record refresh, without closing over stale state.
  const saved = useRef(detail);
  const sequence = useRef(0);
  const invalidate = useCallback(() => {
    sequence.current++;
  }, []);
  const read = useCallback(async () => {
    if (!id) return;
    const request = ++sequence.current;
    const previous = saved.current.key === key ? saved.current.log : null;
    setDetail({ key, log: previous, isLoading: true });
    try {
      const result = await getSystemLog(id);
      if (request !== sequence.current) return;
      if (result.ok) {
        saved.current = { key, log: result.log, isLoading: false };
        setDetail(saved.current);
      } else {
        const retained = result.code === "read" ? previous : null;
        saved.current = { key, log: retained, isLoading: false };
        setDetail(saved.current);
        onFailure(result);
        if (!retained) onUnavailable();
      }
    } catch {
      if (request !== sequence.current) return;
      setDetail({ key, log: previous, isLoading: false });
      onFailure({
        ok: false,
        code: "read",
        error:
          "Unable to load system log details. Select the event again or refocus the page.",
      });
      if (!previous) onUnavailable();
    }
  }, [id, key, onFailure, onUnavailable]);

  useEffect(() => {
    if (!id) return invalidate;
    const timer = setTimeout(() => void read(), 0);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [id, read, invalidate]);

  return {
    selected: detail.key === key && id ? detail.log : null,
    isLoading: !!id && (detail.key !== key || detail.isLoading),
    reload: read,
    invalidate,
  };
};
