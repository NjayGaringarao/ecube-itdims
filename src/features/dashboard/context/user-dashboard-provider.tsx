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
import { listMyBundles } from "../actions/list-my-bundles";
import { useDashboardPage } from "../hooks/use-dashboard-page";
import type { DashboardFailure } from "../lib/contracts";
import { UserDashboardContext } from "./user-dashboard-context";

export const UserDashboardProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const actor = useActor();
  const router = useRouter();
  const [deniedOwner, setDeniedOwner] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const noticeId = useRef(0);
  const enabled = !canManage(actor.role) && deniedOwner !== actor.auth_id;
  const onFailure = useCallback(
    (failure: DashboardFailure) => {
      if (failure.code === "access" || failure.code === "role-changed") {
        setDeniedOwner(actor.auth_id);
        router.refresh();
      }
      if (failure.code !== "role-changed")
        setNotification({ id: ++noticeId.current, message: failure.error });
    },
    [actor.auth_id, router],
  );
  const read = useCallback(
    async (after?: string) => {
      const result = await listMyBundles({ after });
      if (result.ok && result.authId !== actor.auth_id)
        return {
          ok: false,
          code: "role-changed",
          error: "Your signed-in account changed.",
        } as const;
      return result;
    },
    [actor.auth_id],
  );
  const page = useDashboardPage(actor.auth_id, enabled, read, onFailure);
  const { reload } = page;
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);
  return (
    <UserDashboardContext.Provider
      value={{
        bundles: enabled ? page.items : [],
        loading: enabled && page.loading,
        loadingMore: enabled && page.loadingMore,
        failed: !enabled || page.failed,
        hasMore: enabled && !!page.next,
        loadMore: page.loadMore,
        notification,
        dismissNotification: (id) =>
          setNotification((current) => (current?.id === id ? null : current)),
      }}
    >
      {children}
    </UserDashboardContext.Provider>
  );
};
