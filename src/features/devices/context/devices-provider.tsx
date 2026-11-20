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
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [loadingPage, setLoadingPage] = useState<"first" | "more" | null>("first");
  const [detailLoading, setDetailLoading] = useState(false);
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

  const readDetail = async (id: string, refresh = false) => {
    const request = ++detailRequest.current;
    setDetailLoading(true);
    setDetailError("");
    try {
      const result = await getDevice(id);
      if (request !== detailRequest.current) return;
      if (result.ok && result.device) {
        setSelected(result.device);
        if (refresh) {
          setDraft({
            ...result.device,
            brand: result.device.brand ?? "",
            model: result.device.model ?? "",
            serial_no: result.device.serial_no ?? "",
            error: "",
          });
          resetActions();
          setDeleting(false);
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
          setDeleting(false);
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
      if (request === detailRequest.current) setDetailLoading(false);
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
    setSelectedId(null);
    setDetailLoading(false);
    setMode(null);
    setDeleting(false);
    setDraft(emptyDraft());
    resetActions();
    setDetailError("");
  };

  const saveAction = useSaveDevice((device, creating) => {
    setSelected(device);
    setSelectedId(device.id);
    setDraft(emptyDraft());
    setMode("view");
    if (creating) clearFilters();
    setNotice(creating ? "Device created." : "Device updated.");
    setDetailError("");
    reload();
  });

  const deleteAction = useDeleteDevice(() => {
    setDeleting(false);
    setMode(null);
    setSelected(null);
    setSelectedId(null);
    setNotice("Device deleted.");
    setDetailError("");
    reload();
  });

  const pending = saveAction.pending || deleteAction.pending;

  const recoveryRequired =
    saveAction.recoveryRequired || deleteAction.recoveryRequired;

  const isBusy = () => saveAction.isBusy() || deleteAction.isBusy();

  const resetActions = () => {
    saveAction.reset();
    deleteAction.reset();
  };

  const save = (values: Device) => {
    if (
      isBusy() ||
      recoveryRequired ||
      detailLoading ||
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
    if (isBusy() || recoveryRequired || !selected || detailLoading) return;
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
        setQuery,
        setType,
        setStatusFilter,
        setAvailabilityFilter,
        notice,
        error,
        detailError: detailError || deleteAction.error?.error || "",
        saveError: saveAction.error?.error ?? "",
        fields: saveAction.error?.fields ?? {},
        loading: loadingPage === "first",
        loadingMore: loadingPage === "more",
        detailLoading,
        pending,
        recoveryRequired,
        hasMore: next !== null,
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
        deleting,
        setDeleting: (value) => {
          if (!isBusy()) setDeleting(value);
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
          setDeleting(false);
          setDraft(emptyDraft());
          resetActions();
          setNotice("");
          void readDetail(device.id);
        },
        openCreate: () => {
          if (isBusy()) return;
          detailRequest.current++;
          setSelectedId(null);
          setDetailLoading(false);
          setDetailError("");
          resetActions();
          setDraft(emptyDraft());
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (!isBusy() && !detailLoading && !detailError && selected) {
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
          if (!isBusy() && !detailLoading && !detailError && selected)
            setDeleting(true);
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
