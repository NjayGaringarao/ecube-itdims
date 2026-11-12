"use client";

import { useState, type ReactNode } from "react";
import type { Device } from "@/features/devices/lib/types";
import { DevicesContext, type DeviceDraft } from "./devices-context";
// UI preview data only; no inventory or assignment operations are sent to a backend.
const initialDevices: Device[] = [
  {
    id: "M-0012",
    type: "Machine",
    brand: "Hailan",
    model: "X6",
    serial_no: "MEWMTCWEJ09",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "K-0002",
    type: "Keyboard",
    brand: "Logitech",
    model: "MX Keys",
    serial_no: "LG-MX-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "M-0023",
    type: "Mouse",
    brand: "Logitech",
    model: "S24R350",
    serial_no: "SM-S24-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "H-0025",
    type: "Headset",
    brand: "Logitech",
    model: "H390",
    serial_no: "LG-H390-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "C-0034",
    type: "Chair",
    brand: "Generic",
    model: "N/A",
    serial_no: "C-7010-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
  {
    id: "ND-0045",
    type: "Network Device",
    brand: "Sophos Firewall",
    model: "N/A",
    serial_no: "C-7010-0001",
    bundle_id: null,
    condition: "Good",
    status: "Inventory",
  },
];
const emptyDraft = (): DeviceDraft => ({
  id: "",
  type: "Machine",
  brand: "",
  model: "",
  serial_no: "",
  bundle_id: null,
  condition: "Good",
  status: "Inventory",
  error: "",
});

export function DevicesProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<DeviceDraft>(emptyDraft);
  const resetDraft = () => setDraft(emptyDraft());
  const [devices, setDevices] = useState(initialDevices);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const selected = devices.find((device) => device.id === selectedId) ?? null;
  const filtered = devices.filter(
    (device) =>
      (type === "all" || device.type === type) &&
      `${device.type} ${device.brand} ${device.model} ${device.serial_no}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  function save(values: Device) {
    if (mode !== "create" && (mode !== "edit" || !selected)) return;
    const creating = mode === "create";
    const saved = {
      ...values,
      id: creating ? values.id : selected!.id,
    };
    setDevices((current) =>
      creating
        ? [saved, ...current]
        : current.map((device) => (device.id === saved.id ? saved : device)),
    );
    resetDraft();
    setSelectedId(saved.id);
    setMode("view");
    if (creating) {
      setQuery("");
      setType("all");
    }
    setNotice(
      creating
        ? "Device created in this preview."
        : "Device updated in this preview.",
    );
  }

  function close() {
    resetDraft();
    setDeleting(false);
    setMode(null);
  }
  function deleteDevice() {
    if (!selected) return;
    setDevices((current) =>
      current.filter((device) => device.id !== selected.id),
    );
    close();
    setSelectedId(null);
    setNotice("Device deleted from this preview.");
  }

  return (
    <DevicesContext.Provider
      value={{
        devices,
        filtered,
        selected,
        mode,
        query,
        type,
        notice,
        deleting,
        draft,
        selectedId: mode !== null && mode !== "create" ? selectedId : null,
        setQuery,
        setType,
        setDeleting,
        save,
        close,
        deleteDevice,
        updateDraft: (values) =>
          setDraft((current) => ({ ...current, ...values })),
        selectDevice: (device) => {
          resetDraft();
          setSelectedId(device.id);
          setMode("view");
          setNotice("");
        },
        openCreate: () => {
          setDraft({ ...emptyDraft(), id: crypto.randomUUID() });
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (selected) {
            setDraft({ ...selected, error: "" });
            setMode("edit");
          }
        },
        requestDelete: () => {
          if (selected) setDeleting(true);
        },
        cancelForm: () => {
          resetDraft();
          setMode(mode === "edit" ? "view" : null);
        },
        clearFilters: () => {
          setQuery("");
          setType("all");
        },
      }}
    >
      {children}
    </DevicesContext.Provider>
  );
}
