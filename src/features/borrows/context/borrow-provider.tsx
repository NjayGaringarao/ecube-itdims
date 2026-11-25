"use client";

import { useRef, useState, type ReactNode } from "react";
import { createId } from "@/utils/create-id";
import { createBorrow } from "../actions/create-borrow";
import { listBorrowableDevices } from "../actions/list-borrowable-devices";
import { searchBundles } from "../actions/search-bundles";
import { searchActiveBorrow } from "../actions/search-active-borrow";
import { resolveBorrow } from "../actions/resolve-borrow";
import type { ActiveBorrowDevice, BorrowDevice, BorrowInput } from "../lib/types";
import { BorrowContext } from "./borrow-context";

export function BorrowProvider({
  initial,
  children,
}: {
  initial: Awaited<ReturnType<typeof searchActiveBorrow>>;
  children: ReactNode;
}) {
  const [activeBorrows, setActiveBorrows] = useState(initial.ok ? initial.data : null);
  const [devices, setDevices] = useState<BorrowDevice[]>([]);
  const [source, setSource] = useState<string | null>();
  const [receiver, setReceiver] = useState("");
  const [isPending, setIsPending] = useState(false);
  const isBusy = useRef(false);
  const [retry, setRetry] = useState<BorrowInput | null>(null);
  const [error, setError] = useState(initial.ok ? "" : initial.error);
  const [notice, setNotice] = useState("");

  async function refresh() {
    const result = await searchActiveBorrow();
    if (result.ok) setActiveBorrows(result.data);
    if (!result.ok) setError(result.error);
    return result;
  }

  async function reconcileDraft(origin: string | null, receiving: string) {
    const [available, matching] = await Promise.all([
      listBorrowableDevices(origin),
      receiving ? searchBundles(receiving, {
        include_unallocated: false,
        require_eligible_devices: false,
      }) : null,
    ]);
    if (available.ok) {
      setDevices((current) => current.flatMap((item) => {
        const latest = available.data.find((device) => device.id === item.id);
        return latest ? [latest] : [];
      }));
      if (!available.data.some((device) => devices.some((item) => item.id === device.id))) {
        setReceiver("");
      }
    }
    if (matching?.ok && !matching.bundles.some((bundle) => bundle.id === receiving)) {
      setReceiver("");
    }
  }

  function beginMutation() {
    if (isBusy.current) return false;
    isBusy.current = true;
    setIsPending(true);
    return true;
  }

  function endMutation() {
    isBusy.current = false;
    setIsPending(false);
  }

  function discardDraft() {
    if (retry) return;
    setSource(undefined);
    setDevices([]);
    setReceiver("");
  }

  async function create() {
    const input = retry ?? (source !== undefined && devices.length && receiver ? {
      id: createId(),
      devices: devices.map((device) => device.id),
      source,
      receiving: receiver,
    } : null);
    if (!input || !beginMutation()) return false;
    setError("");
    setNotice("");

    try {
      const result = await createBorrow(input);
      if (!result.ok && result.uncertain) {
        setRetry(input);
        setError(result.error);
        return false;
      }

      setRetry(null);
      if (result.ok) {
        setSource(undefined);
        setDevices([]);
        setReceiver("");
        setNotice("Borrow created.");
      }
      await refresh();
      if (!result.ok) {
        await reconcileDraft(input.source, input.receiving);
        setError(result.error);
      }
      return result.ok;
    } catch {
      setRetry(input);
      setError("The result could not be confirmed. Retry the same request to check it.");
      return false;
    } finally {
      endMutation();
    }
  }

  async function resolve(device: ActiveBorrowDevice) {
    if (!beginMutation()) return false;
    setError("");
    setNotice("");
    try {
      const result = await resolveBorrow(device.borrow_device_id);
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      setNotice("Device returned.");
      await refresh();
      return true;
    } catch {
      setError("The return could not be confirmed. Retry to check it.");
      return false;
    } finally {
      endMutation();
    }
  }

  async function reload() {
    if (!beginMutation()) return;
    setError("");
    try {
      await refresh();
      if (source !== undefined && !retry) await reconcileDraft(source, receiver);
    } finally {
      endMutation();
    }
  }

  return (
    <BorrowContext.Provider value={{
      activeBorrows, source, devices, receiver, setReceiver, isPending,
      chooseSource: (selection) => {
        if (selection === source) return;
        setSource(selection);
        setDevices([]);
        setReceiver("");
      },
      removeDevice: (id) => {
        setDevices(devices.filter((device) => device.id !== id));
        if (devices.length === 1) setReceiver("");
      },
      isUncertain: retry !== null, error, notice, create, discardDraft, resolve, reload,
      dismissError: () => setError(""),
      dismissNotice: () => setNotice(""),
      chooseDevice: (selection) => {
        if (selection.bundle_id !== source) return;
        setDevices((current) => current.some((device) => device.id === selection.id)
          ? current
          : [...current, selection]);
      },
    }}>
      {children}
    </BorrowContext.Provider>
  );
}
