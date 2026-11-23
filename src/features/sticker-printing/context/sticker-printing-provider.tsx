"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { clearPrintCandidates } from "../actions/clear-print-candidates";
import { loadPrintCandidates } from "../actions/load-print-candidates";
import { prepareStickerPrint } from "../actions/prepare-sticker-print";
import { removePrintCandidates } from "../actions/remove-print-candidates";
import { updatePrintCandidateCopies } from "../actions/update-print-candidate-copies";
import type { PrintCandidatesPage } from "../lib/types";
import { handOffStickerPrint } from "../lib/print-handoff";
import { StickerPrintingContext } from "./sticker-printing-context";

export function StickerPrintingProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial: PrintCandidatesPage;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(initial);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isMounted = useRef(false);
  const request = useRef(0);

  const fetchPage = useCallback(
    (offset = 0) => {
      const id = ++request.current;
      if (offset) setIsLoadingMore(true);
      else setIsLoading(true);
      setError("");
      startTransition(async () => {
        const result = await loadPrintCandidates(query, offset);
        if (id !== request.current) return;
        if (offset) setIsLoadingMore(false);
        else setIsLoading(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setPage((current) =>
          offset
            ? {
                ...result.data,
                items: [
                  ...current.items,
                  ...result.data.items.filter(
                    (item) =>
                      !current.items.some(
                        (existing) => existing.device_id === item.device_id,
                      ),
                  ),
                ],
              }
            : result.data,
        );
      });
    },
    [query],
  );

  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    const timer = window.setTimeout(() => fetchPage(), 250);
    return () => window.clearTimeout(timer);
  }, [fetchPage]);

  useEffect(() => {
    const refresh = () => fetchPage();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [fetchPage]);

  const selected = useMemo(
    () => page.items.find((item) => item.device_id === selectedId) ?? null,
    [page.items, selectedId],
  );

  const remove = (deviceId: string) => {
    if (isPending || removingId) return;
    setRemovingId(deviceId);
    setError("");
    startTransition(async () => {
      const result = await removePrintCandidates([deviceId]);
      setRemovingId(null);
      if (!result.ok) {
        setError(result.error);
        if (result.uncertain) fetchPage();
        return;
      }
      setSelectedId((current) => (current === deviceId ? null : current));
      setNotice(`${deviceId} was removed from print candidates.`);
      fetchPage();
    });
  };

  const updateCopies = (deviceId: string, copies: number) => {
    if (isPending || removingId) return;
    setIsPending(true);
    setError("");
    startTransition(async () => {
      try {
        const result = await updatePrintCandidateCopies(deviceId, copies);
        if (!result.ok) {
          if (result.uncertain) fetchPage();
          setError(result.error);
          return;
        }
        setPage((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.device_id === deviceId ? { ...item, copies } : item,
          ),
        }));
      } catch {
        setError("Unable to update sticker copies. Please try again.");
      } finally {
        setIsPending(false);
      }
    });
  };

  const startPrint = () => {
    if (isPending || page.total === 0) return;
    setOperationError("");
    const printTab = window.open("", "_blank");
    if (!printTab) {
      setOperationError("Allow pop-ups for this site to open the printer tab.");
      return;
    }
    printTab.document.title = "Preparing sticker print";
    printTab.document.body.textContent = "Preparing sticker print…";
    setIsPending(true);
    startTransition(async () => {
      try {
        const result = await prepareStickerPrint();
        if (!result.ok) {
          printTab.close();
          setOperationError(result.error);
          return;
        }
        if (!printTab.closed) handOffStickerPrint(printTab, result.data);
      } catch {
        printTab.close();
        setOperationError("Unable to prepare the sticker print. Please retry.");
      } finally {
        setIsPending(false);
      }
    });
  };

  const clearCandidates = () => {
    if (isPending || removingId || page.total === 0) return;
    setOperationError("");
    setIsPending(true);
    startTransition(async () => {
      try {
        const result = await clearPrintCandidates();
        if (!result.ok) {
          setOperationError(result.error);
          if (result.uncertain) fetchPage();
          return;
        }
        setSelectedId(null);
        setNotice("Print candidates cleared.");
        fetchPage();
      } catch {
        setOperationError("Unable to confirm that print candidates were cleared.");
        fetchPage();
      } finally {
        setIsPending(false);
      }
    });
  };

  return (
    <StickerPrintingContext.Provider
      value={{
        items: page.items,
        matching: page.matching,
        total: page.total,
        next: page.next,
        query,
        isLoading,
        isLoadingMore,
        isPending,
        removingId,
        error: operationError || error,
        notice,
        selected,
        setQuery: (value) => {
          setSelectedId(null);
          setQuery(value);
        },
        reload: () => {
          setOperationError("");
          fetchPage();
        },
        loadMore: () => {
          if (page.next !== null && !isLoadingMore) fetchPage(page.next);
        },
        select: (item) => setSelectedId(item.device_id),
        closeSelected: () => setSelectedId(null),
        remove,
        updateCopies,
        startPrint,
        clearCandidates,
        dismissNotice: () => setNotice(""),
      }}
    >
      {children}
    </StickerPrintingContext.Provider>
  );
}
