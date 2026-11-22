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
import { addStickerQueueItems } from "@/features/sticker-printing/actions/add-sticker-queue-items";
import { BundlesContext } from "./bundles-context";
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
  const [isStickerQueuePending, setIsStickerQueuePending] = useState(false);
  const [isStickerSelectionMode, setIsStickerSelectionMode] = useState(false);
  const [stickerSelectedBundleIds, setStickerSelectedBundleIds] = useState<string[]>([]);
  const [stickerQueueMessage, setStickerQueueMessage] = useState("");
  const isBusy = useRef(false);
  const isReconciliationRequired = useRef(false);
  const expected = useRef<string | null>(null);
  const request = useRef(0);
  const resetStickerSelection = () => {
    setIsStickerSelectionMode(false);
    setStickerSelectedBundleIds([]);
    setStickerQueueMessage("");
  };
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
    const timer = setTimeout(() => void reload(), 250);
    const focus = () => {
      if (!isBusy.current) void reload();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      requests.current++;
      window.removeEventListener("focus", focus);
    };
  }, [reload]);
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
  const [isDeleting, setIsDeleting] = useState(false);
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
  const persist = async (values: BundleDraft) => {
    if (isBusy.current || isReconciliationRequired.current) return;
    isBusy.current = true;
    setIsPending(true);
    try {
      const result = await saveBundle(values, expected.current);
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
  const deleteBundle = async () => {
    if (!selected || isBusy.current || !expected.current) return;
    isBusy.current = true;
    setIsPending(true);
    try {
      const result = await removeBundle(selected.id, expected.current);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setIsDeleting(false);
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
    if (isBusy.current) return;
    resetStickerSelection();
    resetDraft();
    setMode(null);
    setSelectedId(null);
    selectedRef.current = null;
  };
  const save = () => {
    if (mode !== "create" && mode !== "edit") return;
    if (!draft.name.trim()) {
      setDraft((d) => ({ ...d, error: "Enter a bundle name." }));
      return;
    }
    void persist(draft);
  };
  const addSelectedBundlesToStickerQueue = async () => {
    if (isStickerQueuePending || stickerSelectedBundleIds.length === 0) return;
    const selectedDeviceIds = Array.from(
      new Set(
        bundlesWithRelations
          .filter((bundle) => stickerSelectedBundleIds.includes(bundle.id))
          .flatMap((bundle) => bundle.devices.map((device) => device.id)),
      ),
    );
    if (selectedDeviceIds.length === 0) {
      setStickerQueueMessage("The selected bundles have no official devices.");
      return;
    }
    setIsStickerQueuePending(true);
    setStickerQueueMessage("");
    try {
      const result = await addStickerQueueItems(selectedDeviceIds);
      if (!result.ok) {
        setStickerQueueMessage(result.error);
        return;
      }
      const added = result.data.added.length;
      const existing = result.data.existing.length;
      setStickerQueueMessage(
        existing
          ? `${added} added; ${existing} already in the print queue.`
          : `${added} device${added === 1 ? "" : "s"} added to the print queue.`,
      );
      setIsStickerSelectionMode(false);
      setStickerSelectedBundleIds([]);
    } catch {
      setStickerQueueMessage("Unable to add devices to the print queue.");
    } finally {
      setIsStickerQueuePending(false);
    }
  };
  useEffect(() => {
    if (!isStickerSelectionMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isStickerQueuePending) {
        setIsStickerSelectionMode(false);
        setStickerSelectedBundleIds([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isStickerQueuePending, isStickerSelectionMode]);
  const toggleStickerBundleSelection = (bundleId: string) => {
    if (isStickerQueuePending) return;
    const next = stickerSelectedBundleIds.includes(bundleId)
      ? stickerSelectedBundleIds.filter((id) => id !== bundleId)
      : [...stickerSelectedBundleIds, bundleId];
    setStickerSelectedBundleIds(next);
    if (next.length === 0) setIsStickerSelectionMode(false);
  };
  return (
    <BundlesContext.Provider
      value={{
        isLoading: loadingPage === "first",
        isLoadingMore: loadingPage === "more",
        error,
        isPending,
        isStickerQueuePending,
        isStickerSelectionMode,
        stickerSelectedBundleIds,
        stickerQueueMessage,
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
        setDeploymentFilter: (value) => {
          resetStickerSelection();
          setDeploymentFilter(value);
        },
        notice,
        isDeleting,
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
        setQuery: (value) => {
          resetStickerSelection();
          setQuery(value);
        },
        setIsDeleting,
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
          resetStickerSelection();
          resetDraft();
          selectedRef.current = bundle.id;
          setSelectedId(bundle.id);
          setMode("view");
          setNotice("");
        },
        openCreate: () => {
          if (isBusy.current) return;
          resetStickerSelection();
          resetDraft();
          isReconciliationRequired.current = false;
          expected.current = null;
          setDraft(emptyDraft());
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (selected && !isBusy.current) {
            resetStickerSelection();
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
          resetStickerSelection();
          setDeploymentFilter("all");
          setQuery("");
          setUserFilter("all");
        },
        requestDelete: () => {
          if (selected && !isBusy.current) {
            expected.current = selected.updated_at;
            setIsDeleting(true);
          }
        },
        cancelForm: () => {
          resetDraft();
          setMode(mode === "edit" ? "view" : null);
        },
        close,
        save,
        deleteBundle,
        startStickerBundleSelection: (bundleId) => {
          if (isStickerQueuePending) return;
          setIsStickerSelectionMode(true);
          setStickerQueueMessage("");
          if (bundleId)
            setStickerSelectedBundleIds((current) =>
              current.includes(bundleId) ? current : [...current, bundleId],
            );
        },
        toggleStickerBundleSelection,
        selectLoadedBundlesForStickers: () =>
          setStickerSelectedBundleIds(filtered.map((bundle) => bundle.id)),
        cancelStickerSelection: () => {
          if (!isStickerQueuePending) resetStickerSelection();
        },
        addSelectedBundlesToStickerQueue: () =>
          void addSelectedBundlesToStickerQueue(),
      }}
    >
      {children}
    </BundlesContext.Provider>
  );
};
