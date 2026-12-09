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
import { listMyBundles } from "../actions/list-my-bundles";
import { useDashboardPage } from "../hooks/use-dashboard-page";
import type { DashboardFailure } from "../lib/contracts";
import {
  UserDashboardContext,
  type DashboardDeviceSelection,
} from "./user-dashboard-context";

export const UserDashboardProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const actor = useActor();
  const router = useRouter();
  const [deviceSelection, setDeviceSelection] = useState<{
    authId: string;
    selection: DashboardDeviceSelection;
  } | null>(null);
  const [deniedOwner, setDeniedOwner] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const noticeId = useRef(0);
  const isEnabled = deniedOwner !== actor.auth_id;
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
  const page = useDashboardPage(actor.auth_id, isEnabled, read, onFailure);
  const { reload } = page;
  const selectedDevice =
    deviceSelection?.authId === actor.auth_id
      ? deviceSelection.selection
      : null;
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);
  return (
    <UserDashboardContext.Provider
      value={{
        bundles: isEnabled ? page.items : [],
        selectedDevice,
        selectDeviceForDetails: (device, borrowLabel) =>
          setDeviceSelection({
            authId: actor.auth_id,
            selection: { device, borrowLabel },
          }),
        closeDeviceDetails: () => setDeviceSelection(null),
        isLoading: isEnabled && page.loading,
        isLoadingMore: isEnabled && page.loadingMore,
        isFailed: !isEnabled || page.failed,
        isMoreAvailable: isEnabled && !!page.next,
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
