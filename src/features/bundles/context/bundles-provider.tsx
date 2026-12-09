"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Bundle,
  BundleUser,
  BundleDevice,
  UserBundle,
  BundleDraft,
  BundleDeployment,
} from "@/features/bundles/lib/types";
import { deviceTypes } from "@/features/devices/constant/devices";
import { loadBundles } from "../actions/load-bundles";
import { saveBundle } from "../actions/save-bundle";
import { deleteBundle as removeBundle } from "../actions/delete-bundle";
import { BundlesContext } from "./bundles-context";
import { useActionReason } from "@/features/shared/hooks/use-action-reason";
const emptyDraft = (): BundleDraft => ({
  id: "",
  name: "",
  deployment_id: null,
  user_ids: [],
  device_ids: [],
  error: "",
});
export const BundlesProvider = ({ children }: { children: ReactNode }) => {
  const [query, setQuery] = useState("");
  const [deploymentFilter, setDeploymentFilter] = useState<
    "all" | "deployed" | "undeployed"
  >("all");
  const [next, setNext] = useState<string | null>(null);
  const [pageIds, setPageIds] = useState<string[]>([]);
  const selectedRef = useRef<string | null>(null);
  const [draft, setDraft] = useState<BundleDraft>(emptyDraft);
  const [isChoosingUser, setIsChoosingUser] = useState(false);
  const [isChoosingDevice, setIsChoosingDevice] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceType, setDeviceType] = useState("all");
  const resetDraft = () => {
    setDraft(emptyDraft());
    setIsChoosingUser(false);
    setIsChoosingDevice(false);
    setUserQuery("");
    setDeviceQuery("");
    setDeviceType("all");
  };
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [devices, setDevices] = useState<BundleDevice[]>([]);
  const [users, setUsers] = useState<BundleUser[]>([]);
  const [deployments, setDeployments] = useState<BundleDeployment[]>([]);
  const [userBundles, setUserBundles] = useState<UserBundle[]>([]);
  const [loadingPage, setLoadingPage] = useState<"first" | "more" | null>("first");
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const {
    isReasonDialogOpen,
    requestReason,
    cancelReason,
    confirmReason,
  } = useActionReason();
  const isBusy = useRef(false);
  const isReconciliationRequired = useRef(false);
  const expected = useRef<string | null>(null);
  const request = useRef(0);
  const reload = useCallback(
    async (after?: string) => {
      const sequence = ++request.current;
      setLoadingPage(after ? "more" : "first");
      try {
        const result = await loadBundles({
          query,
          filter: deploymentFilter,
          after,
          selected: selectedRef.current ?? undefined,
        });
        if (sequence !== request.current) return false;
        if (!result.ok) {
          setError(result.error);
          return false;
        }
        const data = result.state;
        const ids = result.pageIds.slice(0, 25);
        setNext(result.pageIds.length > 25 ? ids.at(-1)! : null);
        setPageIds((current) => (after ? [...current, ...ids] : ids));
        setBundles((current) =>
          after
            ? [
                ...current.filter(
                  (b) => !data.bundles.some((n) => n.id === b.id),
                ),
                ...data.bundles,
              ]
            : data.bundles,
        );
        setDevices(data.devices);
        setUsers(data.users);
        setUserBundles(data.userBundles);
        setDeployments(
          data.deployments.map((item) => ({
            ...item,
            room_name:
              data.rooms.find((r) => r.id === item.room_id)?.name ?? "",
          })),
        );
        setError("");
        return true;
      } catch {
        if (sequence === request.current)
          setError("Unable to load bundles. Please retry.");
        return false;
      } finally {
        if (sequence === request.current) setLoadingPage(null);
      }
    },
    [query, deploymentFilter],
  );
  useEffect(() => {
    const requests = request;
    const timer = setTimeout(() => {
      if (!isReasonDialogOpen) void reload();
    }, 250);
    const focus = () => {
      if (!isBusy.current && !isReasonDialogOpen) void reload();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      requests.current++;
      window.removeEventListener("focus", focus);
    };
  }, [isReasonDialogOpen, reload]);
  const bundlesWithRelations = bundles.map((bundle) => ({
    ...bundle,
    deployment:
      deployments.find((item) => item.id === bundle.deployment_id) ?? null,
    users: users.filter((user) =>
      userBundles.some(
        (link) => link.bundle_id === bundle.id && link.user_id === user.id,
      ),
    ),
    devices: devices.filter((device) => device.bundle_id === bundle.id),
    borrowedIn: devices.filter((device) => device.active_borrow?.receiving_bundle_id === bundle.id),
  }));
  const [userFilter, setUserFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [notice, setNotice] = useState("");
  const selected =
    bundlesWithRelations.find((bundle) => bundle.id === selectedId) ?? null;
  const filtered = bundlesWithRelations.filter((bundle) => {
    if (!pageIds.includes(bundle.id)) return false;
    const userSearch = bundle.users
      .map((user) => `${user.name} ${user.username}`)
      .join(" ");
    const deviceSearch = bundle.devices
      .map((device) =>
        [device.id, device.brand, device.model, device.serial_no]
          .filter(Boolean)
          .join(" "),
      )
      .join(" ");
    return (
      (deploymentFilter === "all" ||
        (deploymentFilter === "deployed"
          ? bundle.deployment_id !== null
          : bundle.deployment_id === null)) &&
      (userFilter === "all" ||
        bundle.users.some((user) => user.id === userFilter)) &&
      `${bundle.name} ${userSearch} ${deviceSearch}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  const persist = async (
    values: BundleDraft,
    expectedVersion: string | null,
    reason: string,
  ) => {
    if (isBusy.current || isReconciliationRequired.current) return;
    isBusy.current = true;
    setIsPending(true);
    try {
      const result = await saveBundle(values, expectedVersion, reason);
      if (!result.ok) {
        isReconciliationRequired.current = !!result.uncertain;
        setDraft((d) => ({ ...d, error: result.error }));
        return;
      }
      selectedRef.current = result.id;
      const isRefreshed = await reload();
      if (!isRefreshed) {
        isReconciliationRequired.current = true;
        setDraft((d) => ({
          ...d,
          error:
            "Saved, but details could not be refreshed. Close and refresh before retrying.",
        }));
        expected.current = null;
        return;
      }
      resetDraft();
      selectedRef.current = result.id;
      setSelectedId(result.id);
      setMode("view");
      setNotice("Bundle saved.");
      if (mode === "create") {
        setQuery("");
        setDeploymentFilter("all");
        setUserFilter("all");
      }
    } catch {
      isReconciliationRequired.current = true;
      setDraft((d) => ({
        ...d,
        error:
          "Result could not be confirmed. Close and refresh before retrying.",
      }));
    } finally {
      isBusy.current = false;
      setIsPending(false);
    }
  };
  const performDeleteBundle = async (
    bundleId: string,
    expectedVersion: string,
    reason: string,
  ) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsPending(true);
    try {
      const result = await removeBundle(bundleId, expectedVersion, reason);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMode(null);
      setSelectedId(null);
      selectedRef.current = null;
      resetDraft();
      setNotice("Bundle deleted.");
      await reload();
    } catch {
      setError("Result could not be confirmed. Refresh before retrying.");
    } finally {
      isBusy.current = false;
      setIsPending(false);
    }
  };
  const linkedUsers = users.filter((user) => draft.user_ids.includes(user.id));
  const linkedDevices = devices.filter((device) =>
    draft.device_ids.includes(device.id),
  );
  const availableUsers = users.filter(
    (user) => !draft.user_ids.includes(user.id),
  );
  const availableDevices = devices.filter(
    (device) =>
      !device.active_borrow &&
      ((device.bundle_id === null && device.status === "INVENTORY") ||
        (mode === "edit" && device.bundle_id === selected?.id)) &&
      !draft.device_ids.includes(device.id),
  );
  const originalUsers = selected?.users ?? [];
  const originalDevices = selected?.devices ?? [];
  const isDirty =
    mode === "create" ||
    (!!selected &&
      (draft.name.trim() !== selected.name ||
        draft.deployment_id !== selected.deployment_id ||
        draft.user_ids.length !== originalUsers.length ||
        draft.user_ids.some(
          (id) => !originalUsers.some((user) => user.id === id),
        ) ||
        draft.device_ids.length !== originalDevices.length ||
        draft.device_ids.some(
          (id) => !originalDevices.some((device) => device.id === id),
        )));
  const close = () => {
    if (isBusy.current || isReasonDialogOpen) return;
    resetDraft();
    setMode(null);
    setSelectedId(null);
    selectedRef.current = null;
  };
  const save = () => {
    if (
      (mode !== "create" && mode !== "edit") ||
      isBusy.current ||
      isReasonDialogOpen
    )
      return;
    if (!draft.name.trim()) {
      setDraft((d) => ({ ...d, error: "Enter a bundle name." }));
      return;
    }
    const values = { ...draft };
    const expectedVersion = expected.current;
    requestReason((reason) => void persist(values, expectedVersion, reason));
  };
  return (
    <BundlesContext.Provider
      value={{
        isLoading: loadingPage === "first",
        isLoadingMore: loadingPage === "more",
        error,
        isPending,
        reload: () => reload(),
        next,
        loadMore: () => {
          if (!loadingPage && next) void reload(next);
        },
        bundles,
        deployments,
        filtered,
        selected,
        mode,
        query,
        deploymentFilter,
        setDeploymentFilter,
        notice,
        isReasonDialogOpen,
        cancelReason,
        confirmReason,
        draft,
        isDirty,
        selectedId: mode !== null && mode !== "create" ? selectedId : null,
        linkedUsers,
        linkedDevices,
        availableUsers,
        availableDevices,
        deviceTypes: [...deviceTypes],
        isChoosingUser,
        isChoosingDevice,
        userQuery,
        deviceQuery,
        deviceType,
        setQuery,
        setIsChoosingUser,
        setIsChoosingDevice,
        setUserQuery,
        setDeviceQuery,
        setDeviceType,
        setDeployment: (deployment_id) =>
          setDraft((current) => ({ ...current, deployment_id })),
        setName: (name) => setDraft((current) => ({ ...current, name })),
        selectBundle: (bundle) => {
          if (isBusy.current) return;
          resetDraft();
          selectedRef.current = bundle.id;
          setSelectedId(bundle.id);
          setMode("view");
          setNotice("");
        },
        openCreate: () => {
          if (isBusy.current) return;
          resetDraft();
          isReconciliationRequired.current = false;
          expected.current = null;
          setDraft(emptyDraft());
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (selected && !isBusy.current) {
            isReconciliationRequired.current = false;
            expected.current = selected.updated_at;
            resetDraft();
            setDraft({
              id: selected.id,
              name: selected.name,
              deployment_id: selected.deployment_id,
              user_ids: selected.users.map((user) => user.id),
              device_ids: selected.devices.map((device) => device.id),
              error: "",
            });
            setMode("edit");
          }
        },
        openUserPicker: () => {
          void reload();
          setUserQuery("");
          setIsChoosingUser(true);
        },
        openDevicePicker: () => {
          void reload();
          setDeviceQuery("");
          setDeviceType("all");
          setIsChoosingDevice(true);
        },
        addUser: (user) => {
          setDraft((current) => ({
            ...current,
            user_ids: Array.from(new Set([...current.user_ids, user.id])),
            error: "",
          }));
          setIsChoosingUser(false);
        },
        removeUser: (id) =>
          setDraft((current) => ({
            ...current,
            user_ids: current.user_ids.filter((value) => value !== id),
          })),
        addDevice: (device) => {
          if (!availableDevices.some((item) => item.id === device.id)) return;
          setDraft((current) => ({
            ...current,
            device_ids: Array.from(new Set([...current.device_ids, device.id])),
            error: "",
          }));
          setIsChoosingDevice(false);
        },
        removeDevice: (id) => {
          if (devices.some((device) => device.id === id && device.active_borrow)) return;
          setDraft((current) => ({
            ...current,
            device_ids: current.device_ids.filter((value) => value !== id),
          }));
        },
        clearSearch: () => {
          setDeploymentFilter("all");
          setQuery("");
          setUserFilter("all");
        },
        requestDelete: () => {
          if (!selected || isBusy.current || isReasonDialogOpen) return;
          const bundle = selected;
          expected.current = bundle.updated_at;
          requestReason((reason) =>
            void performDeleteBundle(bundle.id, bundle.updated_at, reason),
          );
        },
        cancelForm: () => {
          if (isReasonDialogOpen) return;
          resetDraft();
          setMode(mode === "edit" ? "view" : null);
        },
        close,
        save,
      }}
    >
      {children}
    </BundlesContext.Provider>
  );
};
