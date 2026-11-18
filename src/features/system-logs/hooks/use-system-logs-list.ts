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
  loading: boolean;
  loadingMore: boolean;
  failed: boolean;
};
const emptyPage = (key: string): PageState => ({
  key,
  logs: [],
  next: null,
  loading: true,
  loadingMore: false,
  failed: false,
});

export const useSystemLogsList = (
  filters: Omit<SystemLogsQuery, "after">,
  owner: string,
  onFailure: (failure: SystemLogsFailure) => void,
) => {
  const { query, type, sortOrder } = filters;
  const key = JSON.stringify([owner, query, type, sortOrder]);
  const [page, setPage] = useState<PageState>(() => emptyPage(key));
  const sequence = useRef(0);
  const busy = useRef(false);
  const previousQuery = useRef(query);
  const invalidate = useCallback(() => {
    sequence.current++;
    busy.current = false;
  }, []);
  const read = useCallback(
    async (after?: SystemLogsCursor) => {
      if (after && busy.current) return;
      const request = ++sequence.current;
      busy.current = true;
      setPage((current) => ({
        ...(current.key === key ? current : emptyPage(key)),
        loading: !after,
        loadingMore: !!after,
        failed: false,
      }));
      try {
        const result = await listSystemLogs({ query, type, sortOrder, after });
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
              loading: false,
              loadingMore: false,
              failed: false,
            };
          });
        } else {
          setPage((current) => ({
            ...(current.key === key ? current : emptyPage(key)),
            ...(result.code === "forbidden" ? { logs: [], next: null } : {}),
            loading: false,
            loadingMore: false,
            failed: true,
          }));
          onFailure(result);
        }
      } catch {
        if (request !== sequence.current) return;
        setPage((current) => ({
          ...(current.key === key ? current : emptyPage(key)),
          loading: false,
          loadingMore: false,
          failed: true,
        }));
        onFailure({
          ok: false,
          code: "read",
          error: "Unable to load system logs. Refocus the page to try again.",
        });
      } finally {
        if (request === sequence.current) busy.current = false;
      }
    },
    [key, query, type, sortOrder, onFailure],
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
