"use client";

import { useRef, useState, type ReactNode } from "react";
import { deviceTypes } from "@/features/devices/constant/devices";
import type { Device, DeviceType } from "@/features/devices/lib/types";
import { DashboardContext } from "./dashboard-context";

// Dashboard-local mock data. Other features retain independent data ownership.
const devices: Device[] = [
  { id: "M-0012", type: "MACHINE", brand: "Hailan", model: "X6", serial_no: "MEWMTCWEJ09", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "M-0013", type: "MACHINE", brand: "Dell", model: "OptiPlex 7010", serial_no: "DL-7010-0013", bundle_id: null, condition: "NEW", status: "INVENTORY" },
  { id: "M-0014", type: "MACHINE", brand: "HP", model: "ProDesk 400", serial_no: "HP-400-0014", bundle_id: "1", condition: "GOOD", status: "INVENTORY" },
  { id: "K-0002", type: "KEYBOARD", brand: "Logitech", model: "MX Keys", serial_no: "LG-MX-0001", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "MS-0023", type: "MOUSE", brand: "Logitech", model: "M185", serial_no: "LG-M185-0023", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "H-0025", type: "HEADSET", brand: "Logitech", model: "H390", serial_no: "LG-H390-0025", bundle_id: null, condition: "FAIR", status: "INVENTORY" },
  { id: "H-0026", type: "HEADSET", brand: "Logitech", model: "H390", serial_no: "LG-H390-0026", bundle_id: null, condition: "POOR", status: "FOR_DISPOSAL" },
  { id: "WC-0001", type: "WEBCAM", brand: "Logitech", model: "C270", serial_no: "LG-C270-0001", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "RT-0001", type: "ROUTER", brand: "TP-Link", model: "Archer AX23", serial_no: "TP-AX23-0001", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "C-0034", type: "CHAIR", brand: "Generic", model: "Office Chair", serial_no: "C-0034-0001", bundle_id: null, condition: "GOOD", status: "INVENTORY" },
  { id: "SW-0001", type: "SWITCH", brand: "TP-Link", model: "TL-SG108", serial_no: "TP-SG108-0001", bundle_id: null, condition: "POOR", status: "DISPOSED" },
];

export function DashboardProvider({ children }: { children: ReactNode }) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const [selectedType, setSelectedType] = useState<DeviceType | null>(null);
  const [deviceSearch, setDeviceSearch] = useState("");
  const available = devices.filter((device) => device.bundle_id === null && device.status === "INVENTORY");
  const counts = deviceTypes.map((type) => ({ type, count: available.filter((device) => device.type === type).length }));
  const selectedDevices = available.filter((device) => device.type === selectedType);
  const query = deviceSearch.trim().toLowerCase();
  const filteredDevices = selectedDevices.filter((device) =>
    [device.id, device.brand, device.model, device.serial_no].some((value) =>
      (value ?? "").toLowerCase().includes(query),
    ),
  );
  return <DashboardContext.Provider value={{ counts, selectedType, selectedDevices, deviceSearch, setDeviceSearch, filteredDevices, selectType: (type) => { triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setDeviceSearch(""); setSelectedType(type); }, restoreFocus: () => triggerRef.current?.focus(), close: () => setSelectedType(null) }}>{children}</DashboardContext.Provider>;
}
