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
import { DevicesContext, type DeviceDraft } from "./devices-context";
import { useSelectedIdQuery } from "@/features/shared/hooks/use-selected-id-query";

const emptyDraft = (): DeviceDraft => ({
  id: "",
  type: "MACHINE",
  brand: "",
  model: "",
  serial_no: "",
  remarks: "",
  bundle_id: null,
  condition: "GOOD",
  status: "INVENTORY",
  error: "",
});

export const DevicesProvider = ({ children }: { children: ReactNode }) => {
  const {
    selectedId: selectedIdFromUrl,
    setSelectedId: setSelectedIdInUrl,
  } = useSelectedIdQuery();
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
            remarks: result.device.remarks ?? "",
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
    setQuery("");
    setType("all");
    setStatusFilter("all");
    setAvailabilityFilter("all");
  };

  const close = () => {
    if (isBusy()) return;
    detailRequest.current++;
    setSelectedIdInUrl(null);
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
    setSelectedIdInUrl(device.id);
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
    setSelectedIdInUrl(null);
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

  const visibleDevices =
    selected && selectedIdFromUrl === selected.id
      ? devices.some((device) => device.id === selected.id)
        ? devices.map((device) =>
            device.id === selected.id ? selected : device,
          )
        : [selected, ...devices]
      : devices;

  return (
    <DevicesContext.Provider
      value={{
        devices,
        filtered: visibleDevices,
        selected,
        selectedId: mode !== null && mode !== "create" ? selectedId : null,
        mode,
        query,
        type,
        statusFilter,
        availabilityFilter,
        setQuery,
        setType,
        setStatusFilter,
        setAvailabilityFilter,
        notice,
        error,
        detailError: detailError || deleteAction.error?.error || "",
        saveError: saveAction.error?.error ?? "",
        fields: saveAction.error?.fields ?? {},
        isLoading: loadingPage === "first",
        isLoadingMore: loadingPage === "more",
        isDetailLoading,
        isPending,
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
        selectedIdFromUrl,
        updateDraft: (values) => {
          if (!isBusy()) setDraft((current) => ({ ...current, ...values }));
        },
        selectDevice: (device) => {
          if (isBusy()) return;
          setSelectedIdInUrl(device.id);
          setSelectedId(device.id);
          setSelected(null);
          setMode("view");
          setIsDeleting(false);
          setDraft(emptyDraft());
          resetActions();
          setNotice("");
          void readDetail(device.id);
        },
        selectDeviceById: (id) => {
          if (isBusy() || !id.trim()) return;
          setSelectedId(id);
          setSelected(null);
          setMode("view");
          setIsDeleting(false);
          setDraft(emptyDraft());
          resetActions();
          setNotice("");
          void readDetail(id);
        },
        openCreate: () => {
          if (isBusy()) return;
          detailRequest.current++;
          setSelectedIdInUrl(null);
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
              remarks: selected.remarks ?? "",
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
      }}
    >
      {children}
    </DevicesContext.Provider>
  );
};
