"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useActor } from "@/features/app-shell/context/use-actor";
import { canManage } from "@/features/app-shell/lib/access";
import {
  isSystemLogCategory,
  systemLogCategories,
} from "../constant/system-logs";
import { useSystemLogsList } from "../hooks/use-system-logs-list";
import { useSystemLogDetail } from "../hooks/use-system-log-detail";
import type { SystemLogsFailure, SystemLogsQuery } from "../lib/contracts";
import { SystemLogsContext } from "./system-logs-context";

export const SystemLogsProvider = ({ children }: { children: ReactNode }) => {
  const actor = useActor();
  const router = useRouter();
  const [filters, setFilters] = useState<Omit<SystemLogsQuery, "after">>({
    query: "",
    category: "all",
    sortOrder: "date-desc",
  });
  const [selection, setSelection] = useState<{
    owner: string;
    id: string;
  } | null>(null);
  const [deniedOwner, setDeniedOwner] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const noticeId = useRef(0);
  const isAllowed = canManage(actor.role) && deniedOwner !== actor.auth_id;
  const selectedId =
    isAllowed && selection?.owner === actor.auth_id ? selection.id : null;
  const onFailure = useCallback(
    (failure: SystemLogsFailure) => {
      setNotification({ id: ++noticeId.current, message: failure.error });
      if (failure.code === "forbidden") {
        setDeniedOwner(actor.auth_id);
        setSelection(null);
        router.refresh();
      }
    },
    [actor.auth_id, router],
  );
  const unavailable = useCallback(() => setSelection(null), []);
  const list = useSystemLogsList(filters, actor.auth_id, onFailure);
  const detail = useSystemLogDetail(
    selectedId,
    actor.auth_id,
    onFailure,
    unavailable,
  );
  const { reload: reloadList } = list;
  const { reload: reloadDetail } = detail;

  useEffect(() => {
    const focus = () => {
      reloadList();
      void reloadDetail();
    };
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [reloadList, reloadDetail]);

  const updateFilters = (patch: Partial<typeof filters>) => {
    if (
      Object.entries(patch).every(
        ([key, value]) => filters[key as keyof typeof filters] === value,
      )
    ) {
      list.reload();
      return;
    }
    list.invalidate();
    setFilters((current) => ({ ...current, ...patch }));
  };
  const close = () => {
    detail.invalidate();
    setSelection(null);
  };

  return (
    <SystemLogsContext.Provider
      value={{
        systemLogs: isAllowed ? list.logs : [],
        isLoading: isAllowed && list.isLoading,
        isLoadingMore: isAllowed && list.isLoadingMore,
        isFailed: !isAllowed || list.isFailed,
        isMoreAvailable: isAllowed && !!list.next,
        loadMore: list.loadMore,
        refreshSystemLogs: list.reload,
        isDetailLoading: isAllowed && detail.isLoading,
        selectedId,
        selected: isAllowed ? detail.selected : null,
        categories: systemLogCategories,
        ...filters,
        setQuery: (query) => updateFilters({ query }),
        setCategory: (value) => {
          if (value === "all" || isSystemLogCategory(value))
            updateFilters({ category: value });
        },
        setSortOrder: (sortOrder) => updateFilters({ sortOrder }),
        selectSystemLog: (log) => {
          if (!isAllowed) return;
          if (selectedId === log.id) {
            void detail.reload();
            return;
          }
          detail.invalidate();
          setSelection({ owner: actor.auth_id, id: log.id });
        },
        clearFilters: () =>
          updateFilters({
            query: "",
            category: "all",
            sortOrder: "date-desc",
          }),
        close,
        notification,
        dismissNotification: (id) =>
          setNotification((current) => (current?.id === id ? null : current)),
      }}
    >
      {children}
    </SystemLogsContext.Provider>
  );
};
