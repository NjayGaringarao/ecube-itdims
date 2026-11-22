"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Device, DeviceWithBundle } from "../lib/types";
import { deviceInput } from "../lib/contracts";
import { listDevices } from "../actions/list-devices";
import { getDevice } from "../actions/get-device";
import { useSaveDevice } from "../hooks/use-save-device";
import { useDeleteDevice } from "../hooks/use-delete-device";
import { addStickerQueueItems } from "@/features/sticker-printing/actions/add-sticker-queue-items";
import { DevicesContext, type DeviceDraft } from "./devices-context";

const emptyDraft = (): DeviceDraft => ({
  id: "",
  type: "MACHINE",
  brand: "",
  model: "",
  serial_no: "",
  bundle_id: null,
  condition: "GOOD",
  status: "INVENTORY",
  error: "",
});

export const DevicesProvider = ({ children }: { children: ReactNode }) => {
  const [devices, setDevices] = useState<DeviceWithBundle[]>([]);
  const [selected, setSelected] = useState<DeviceWithBundle | null>(null);
  const [draft, setDraft] = useState<DeviceDraft>(emptyDraft);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "available" | "in-use"
  >("all");
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [isStickerQueuePending, setIsStickerQueuePending] = useState(false);
  const [isStickerSelectionMode, setIsStickerSelectionMode] = useState(false);
  const [stickerSelectedIds, setStickerSelectedIds] = useState<string[]>([]);
  const [stickerQueueMessage, setStickerQueueMessage] = useState("");
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [loadingPage, setLoadingPage] = useState<"first" | "more" | null>("first");
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const reload = () => {
    listRequest.current++;
    setRevision((value) => value + 1);
  };

  const cancelStickerSelection = () => {
    if (isStickerQueuePending) return;
    setIsStickerSelectionMode(false);
    setStickerSelectedIds([]);
    setStickerQueueMessage("");
  };

  const resetStickerSelection = () => {
    setIsStickerSelectionMode(false);
    setStickerSelectedIds([]);
    setStickerQueueMessage("");
  };

  const addStickerSelectionToQueue = async () => {
    if (isStickerQueuePending || stickerSelectedIds.length === 0) return;
    setIsStickerQueuePending(true);
    setStickerQueueMessage("");
    try {
      const result = await addStickerQueueItems(stickerSelectedIds);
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
      setStickerSelectedIds([]);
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
        setStickerSelectedIds([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isStickerQueuePending, isStickerSelectionMode]);
  const toggleStickerSelection = (deviceId: string) => {
    if (isStickerQueuePending) return;
    const next = stickerSelectedIds.includes(deviceId)
      ? stickerSelectedIds.filter((id) => id !== deviceId)
      : [...stickerSelectedIds, deviceId];
    setStickerSelectedIds(next);
    if (next.length === 0) setIsStickerSelectionMode(false);
  };

  useEffect(() => {
    const focus = () => setRevision((value) => value + 1);
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, []);

  const readPage = useCallback(
    async (after?: string) => {
      const request = ++listRequest.current;
      setLoadingPage(after ? "more" : "first");
      setError("");
      try {
        const result = await listDevices({
          query,
          type,
          status: statusFilter,
          availability: availabilityFilter,
          after,
        });
        if (request !== listRequest.current) return;
        if (result.ok) {
          setDevices((current) =>
            after
              ? [
                  ...current,
                  ...result.devices.filter(
                    (d) => !current.some((item) => item.id === d.id),
                  ),
                ]
              : result.devices,
          );
          setNext(result.next);
        } else setError(result.error);
      } catch {
        if (request === listRequest.current)
          setError("Unable to load devices. Please retry.");
      } finally {
        if (request === listRequest.current) setLoadingPage(null);
      }
    },
    [query, type, statusFilter, availabilityFilter],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDevices([]);
      setNext(null);
      void readPage();
    }, 300);
    const requests = listRequest;
    return () => {
      clearTimeout(timer);
      requests.current++;
    };
  }, [readPage, revision]);

  useEffect(
    () => () => {
      detailRequest.current++;
    },
    [],
  );

  const readDetail = async (id: string, isRefresh = false) => {
    const request = ++detailRequest.current;
    setIsDetailLoading(true);
    setDetailError("");
    try {
      const result = await getDevice(id);
      if (request !== detailRequest.current) return;
      if (result.ok && result.device) {
        setSelected(result.device);
        if (isRefresh) {
          setDraft({
            ...result.device,
            brand: result.device.brand ?? "",
            model: result.device.model ?? "",
            serial_no: result.device.serial_no ?? "",
            error: "",
          });
          resetActions();
          setIsDeleting(false);
          if (mode === "create") {
            setSelectedId(result.device.id);
            setMode("view");
          }
        }
      } else {
        setDetailError(result.ok ? "Unable to load device." : result.error);
        if (!result.ok && result.code === "not-found") {
          setSelected(null);
          resetActions();
          setIsDeleting(false);
          if (mode === "create")
            setDraft((current) => ({
              ...current,
              error: "No saved device found. You can retry creation.",
            }));
        }
      }
    } catch {
      if (request === detailRequest.current)
        setDetailError("Unable to load device details. Retry.");
    } finally {
      if (request === detailRequest.current) setIsDetailLoading(false);
    }
  };

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const clearFilters = () => {
    resetStickerSelection();
    setQuery("");
    setType("all");
    setStatusFilter("all");
    setAvailabilityFilter("all");
  };

  const close = () => {
    if (isBusy()) return;
    detailRequest.current++;
    setSelectedId(null);
    setIsDetailLoading(false);
    setMode(null);
    setIsDeleting(false);
    setDraft(emptyDraft());
    resetActions();
    setDetailError("");
  };

  const saveAction = useSaveDevice((device, isCreating) => {
    setSelected(device);
    setSelectedId(device.id);
    setDraft(emptyDraft());
    setMode("view");
    if (isCreating) clearFilters();
    setNotice(isCreating ? "Device created." : "Device updated.");
    setDetailError("");
    reload();
  });

  const deleteAction = useDeleteDevice(() => {
    setIsDeleting(false);
    setMode(null);
    setSelected(null);
    setSelectedId(null);
    setNotice("Device deleted.");
    setDetailError("");
    reload();
  });

  const isPending = saveAction.isPending || deleteAction.isPending;

  const isRecoveryRequired =
    saveAction.isRecoveryRequired || deleteAction.isRecoveryRequired;

  const isBusy = () => saveAction.isBusy() || deleteAction.isBusy();

  const resetActions = () => {
    saveAction.reset();
    deleteAction.reset();
  };

  const save = (values: Device) => {
    if (
      isBusy() ||
      isRecoveryRequired ||
      isDetailLoading ||
      (mode !== "create" && (mode !== "edit" || !selected))
    )
      return;
    setDraft((current) => ({ ...current, error: "" }));
    saveAction.submit({
      values: deviceInput(values),
      original: mode === "create" ? null : selected,
    });
  };

  const deleteDevice = () => {
    if (isBusy() || isRecoveryRequired || !selected || isDetailLoading) return;
    setDetailError("");
    deleteAction.submit(selected);
  };

  return (
    <DevicesContext.Provider
      value={{
        devices,
        filtered: devices,
        selected,
        selectedId: mode !== null && mode !== "create" ? selectedId : null,
        mode,
        query,
        type,
        statusFilter,
        availabilityFilter,
        setQuery: (value) => {
          resetStickerSelection();
          setQuery(value);
        },
        setType: (value) => {
          resetStickerSelection();
          setType(value);
        },
        setStatusFilter: (value) => {
          resetStickerSelection();
          setStatusFilter(value);
        },
        setAvailabilityFilter: (value) => {
          resetStickerSelection();
          setAvailabilityFilter(value);
        },
        notice,
        error,
        detailError: detailError || deleteAction.error?.error || "",
        saveError: saveAction.error?.error ?? "",
        fields: saveAction.error?.fields ?? {},
        isLoading: loadingPage === "first",
        isLoadingMore: loadingPage === "more",
        isDetailLoading,
        isPending,
        isStickerQueuePending,
        isStickerSelectionMode,
        stickerSelectedIds,
        stickerQueueMessage,
        isRecoveryRequired,
        isMoreAvailable: next !== null,
        reload,
        loadMore: () => {
          if (!loadingPage && next) void readPage(next);
        },
        refreshDetail: () => {
          if (!isBusy()) {
            reload();
            const id = mode === "create" ? draft.id.trim() : selectedId;
            if (id) void readDetail(id, true);
          }
        },
        isDeleting,
        setIsDeleting: (value) => {
          if (!isBusy()) setIsDeleting(value);
        },
        draft,
        updateDraft: (values) => {
          if (!isBusy()) setDraft((current) => ({ ...current, ...values }));
        },
        selectDevice: (device) => {
          if (isBusy()) return;
          setSelectedId(device.id);
          setSelected(null);
          setMode("view");
          setIsDeleting(false);
          setDraft(emptyDraft());
          resetActions();
          setNotice("");
          void readDetail(device.id);
        },
        openCreate: () => {
          if (isBusy()) return;
          detailRequest.current++;
          setSelectedId(null);
          setIsDetailLoading(false);
          setDetailError("");
          resetActions();
          setDraft(emptyDraft());
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (!isBusy() && !isDetailLoading && !detailError && selected) {
            setDraft({
              ...selected,
              brand: selected.brand ?? "",
              model: selected.model ?? "",
              serial_no: selected.serial_no ?? "",
              error: "",
            });
            resetActions();
            setMode("edit");
          }
        },
        requestDelete: () => {
          if (!isBusy() && !isDetailLoading && !detailError && selected)
            setIsDeleting(true);
        },
        cancelForm: () => {
          if (!isBusy()) {
            setDraft(emptyDraft());
            resetActions();
            setMode(mode === "edit" ? "view" : null);
          }
        },
        save,
        close,
        deleteDevice,
        clearFilters,
        startStickerSelection: (deviceId) => {
          if (isStickerQueuePending) return;
          setIsStickerSelectionMode(true);
          setStickerQueueMessage("");
          if (deviceId)
            setStickerSelectedIds((current) =>
              current.includes(deviceId) ? current : [...current, deviceId],
            );
        },
        toggleStickerSelection,
        selectLoadedForStickers: () =>
          setStickerSelectedIds(devices.map((device) => device.id)),
        cancelStickerSelection,
        addStickerSelectionToQueue: () => void addStickerSelectionToQueue(),
      }}
    >
      {children}
    </DevicesContext.Provider>
  );
};
