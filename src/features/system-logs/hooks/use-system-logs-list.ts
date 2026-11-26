"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { listSystemLogs } from "../actions/list-system-logs";
import type { SystemLog } from "../lib/types";
import type {
  SystemLogsCursor,
  SystemLogsFailure,
  SystemLogsQuery,
} from "../lib/contracts";

type PageState = {
  key: string;
  logs: SystemLog[];
  next: SystemLogsCursor | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  isFailed: boolean;
};
const emptyPage = (key: string): PageState => ({
  key,
  logs: [],
  next: null,
  isLoading: true,
  isLoadingMore: false,
  isFailed: false,
});

export const useSystemLogsList = (
  filters: Omit<SystemLogsQuery, "after">,
  owner: string,
  onFailure: (failure: SystemLogsFailure) => void,
) => {
  const { query, category, sortOrder } = filters;
  const key = JSON.stringify([owner, query, category, sortOrder]);
  const [page, setPage] = useState<PageState>(() => emptyPage(key));
  const sequence = useRef(0);
  const isBusy = useRef(false);
  const previousQuery = useRef(query);
  const invalidate = useCallback(() => {
    sequence.current++;
    isBusy.current = false;
  }, []);
  const read = useCallback(
    async (after?: SystemLogsCursor) => {
      if (after && isBusy.current) return;
      const request = ++sequence.current;
      isBusy.current = true;
      setPage((current) => ({
        ...(current.key === key ? current : emptyPage(key)),
        isLoading: !after,
        isLoadingMore: !!after,
        isFailed: false,
      }));
      try {
        const result = await listSystemLogs({
          query,
          category,
          sortOrder,
          after,
        });
        if (request !== sequence.current) return;
        if (result.ok) {
          setPage((current) => {
            const existing = after && current.key === key ? current.logs : [];
            const ids = new Set(existing.map((log) => log.id));
            return {
              key,
              logs: [
                ...existing,
                ...result.logs.filter((log) => !ids.has(log.id)),
              ],
              next: result.next,
              isLoading: false,
              isLoadingMore: false,
              isFailed: false,
            };
          });
        } else {
          setPage((current) => ({
            ...(current.key === key ? current : emptyPage(key)),
            ...(result.code === "forbidden" ? { logs: [], next: null } : {}),
            isLoading: false,
            isLoadingMore: false,
            isFailed: true,
          }));
          onFailure(result);
        }
      } catch {
        if (request !== sequence.current) return;
        setPage((current) => ({
          ...(current.key === key ? current : emptyPage(key)),
          isLoading: false,
          isLoadingMore: false,
          isFailed: true,
        }));
        onFailure({
          ok: false,
          code: "read",
          error: "Unable to load system logs. Refocus the page to try again.",
        });
      } finally {
        if (request === sequence.current) isBusy.current = false;
      }
    },
    [key, query, category, sortOrder, onFailure],
  );

  useEffect(() => {
    const delay = previousQuery.current === query ? 0 : 300;
    previousQuery.current = query;
    const timer = setTimeout(() => void read(), delay);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [query, read, invalidate]);

  const current = page.key === key ? page : emptyPage(key);
  return {
    ...current,
    invalidate,
    reload: useCallback(() => {
      invalidate();
      void read();
    }, [invalidate, read]),
    loadMore: () => {
      if (current.next) void read(current.next);
    },
  };
};
