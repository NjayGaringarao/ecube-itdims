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
import type { DeviceType } from "@/features/devices/lib/types";
import { listAvailableDevices } from "../actions/list-available-devices";
import { useAvailableDeviceCounts } from "../hooks/use-available-device-counts";
import { useDashboardPage } from "../hooks/use-dashboard-page";
import type {
  DashboardFailure,
  DashboardPage,
  DashboardResult,
} from "../lib/contracts";
import type { DashboardDevice } from "../lib/types";
import { DashboardContext } from "./dashboard-context";

export const DashboardProvider = ({ children }: { children: ReactNode }) => {
  const actor = useActor();
  const router = useRouter();
  const triggerRef = useRef<HTMLElement | null>(null);
  const [selection, setSelection] = useState<{
    owner: string;
    type: DeviceType;
  } | null>(null);
  const [deviceSearch, setSearch] = useState("");
  const [deniedOwner, setDeniedOwner] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const noticeId = useRef(0);
  const isEnabled = canManage(actor.role) && deniedOwner !== actor.auth_id;
  const selectedType =
    isEnabled && selection?.owner === actor.auth_id ? selection.type : null;
  const onFailure = useCallback(
    (failure: DashboardFailure) => {
      if (failure.code === "access" || failure.code === "role-changed") {
        setDeniedOwner(actor.auth_id);
        setSelection(null);
        router.refresh();
      }
      if (failure.code !== "role-changed")
        setNotification({ id: ++noticeId.current, message: failure.error });
    },
    [actor.auth_id, router],
  );
  const counts = useAvailableDeviceCounts(actor.auth_id, isEnabled, onFailure);
  const read = useCallback(
    async (
      after?: string,
    ): Promise<DashboardResult<DashboardPage<DashboardDevice>>> => {
      if (!selectedType)
        return {
          ok: true,
          authId: actor.auth_id,
          data: { items: [], next: null },
        };
      const result = await listAvailableDevices({
        type: selectedType,
        query: deviceSearch,
        after,
      });
      if (result.ok && result.authId !== actor.auth_id)
        return {
          ok: false,
          code: "role-changed",
          error: "Your signed-in account changed.",
        };
      return result;
    },
    [selectedType, deviceSearch, actor.auth_id],
  );
  const devices = useDashboardPage(
    JSON.stringify([actor.auth_id, selectedType, deviceSearch]),
    !!selectedType,
    read,
    onFailure,
    300,
  );
  const { reload: reloadCounts } = counts;
  const { reload: reloadDevices } = devices;
  useEffect(() => {
    const focus = () => {
      void reloadCounts();
      reloadDevices();
    };
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [reloadCounts, reloadDevices]);
  return (
    <DashboardContext.Provider
      value={{
        counts: counts.counts,
        isCountsLoading: counts.loading,
        selectedType,
        selectedDevices: devices.items,
        deviceSearch,
        setDeviceSearch: (value) => {
          if (value !== deviceSearch) {
            devices.invalidate();
            setSearch(value);
          }
        },
        isDevicesLoading: devices.loading,
        isDevicesLoadingMore: devices.loadingMore,
        isDevicesFailed: devices.failed,
        isMoreDevicesAvailable: !!devices.next,
        loadMoreDevices: devices.loadMore,
        selectType: (type) => {
          triggerRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          devices.invalidate();
          setSearch("");
          setSelection({ owner: actor.auth_id, type });
          void reloadCounts();
        },
        restoreFocus: () => triggerRef.current?.focus(),
        close: () => {
          devices.invalidate();
          setSelection(null);
        },
        notification,
        dismissNotification: (id) =>
          setNotification((current) => (current?.id === id ? null : current)),
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
};
