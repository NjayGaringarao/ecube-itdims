"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DashboardFailure,
  DashboardPage,
  DashboardResult,
} from "../lib/contracts";

type State<T> = DashboardPage<T> & {
  key: string;
  loading: boolean;
  loadingMore: boolean;
  failed: boolean;
};
const emptyState = <T>(key: string): State<T> => ({
  key,
  items: [],
  next: null,
  loading: true,
  loadingMore: false,
  failed: false,
});

// Shared only by the dashboard's two read views; no records are stored across features.
export const useDashboardPage = <T extends { id: string }>(
  key: string,
  enabled: boolean,
  read: (after?: string) => Promise<DashboardResult<DashboardPage<T>>>,
  onFailure: (failure: DashboardFailure) => void,
  delay = 0,
) => {
  const [state, setState] = useState<State<T>>(() => emptyState(key));
  const sequence = useRef(0);
  const busy = useRef(false);
  const invalidate = useCallback(() => {
    sequence.current++;
    busy.current = false;
  }, []);
  const fetchPage = useCallback(
    async (after?: string) => {
      if (!enabled || (after && busy.current)) return;
      const request = ++sequence.current;
      busy.current = true;
      setState((current) => ({
        ...(current.key === key ? current : emptyState<T>(key)),
        loading: !after,
        loadingMore: !!after,
        failed: false,
      }));
      try {
        const result = await read(after);
        if (request !== sequence.current) return;
        if (result.ok) {
          setState((current) => {
            const previous = after && current.key === key ? current.items : [];
            const ids = new Set(previous.map((item) => item.id));
            return {
              key,
              items: [
                ...previous,
                ...result.data.items.filter((item) => !ids.has(item.id)),
              ],
              next: result.data.next,
              loading: false,
              loadingMore: false,
              failed: false,
            };
          });
        } else {
          const denied =
            result.code === "access" || result.code === "role-changed";
          setState((current) => ({
            ...(current.key === key && !denied ? current : emptyState<T>(key)),
            loading: false,
            loadingMore: false,
            failed: true,
          }));
          onFailure(result);
        }
      } catch {
        if (request !== sequence.current) return;
        setState((current) => ({
          ...(current.key === key ? current : emptyState<T>(key)),
          loading: false,
          loadingMore: false,
          failed: true,
        }));
        onFailure({
          ok: false,
          code: "read",
          error:
            "Unable to load dashboard data. Refocus the page to try again.",
        });
      } finally {
        if (request === sequence.current) busy.current = false;
      }
    },
    [enabled, key, read, onFailure],
  );
  useEffect(() => {
    if (!enabled) return invalidate;
    const timer = setTimeout(() => void fetchPage(), delay);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [enabled, fetchPage, delay, invalidate]);
  const current = enabled
    ? state.key === key
      ? state
      : emptyState<T>(key)
    : { ...emptyState<T>(key), loading: false };
  const reload = useCallback(() => {
    invalidate();
    void fetchPage();
  }, [invalidate, fetchPage]);
  return {
    ...current,
    invalidate,
    reload,
    loadMore: () => {
      if (current.next) void fetchPage(current.next);
    },
  };
};
