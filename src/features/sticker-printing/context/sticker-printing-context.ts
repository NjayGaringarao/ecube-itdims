"use client";

import { createContext } from "react";
import type { StickerQueueItem } from "../lib/types";

export type StickerPrintingContextValue = {
  items: StickerQueueItem[];
  matching: number;
  total: number;
  next: number | null;
  query: string;
  isLoading: boolean;
  isLoadingMore: boolean;
  isPending: boolean;
  removingId: string | null;
  error: string;
  notice: string;
  selected: StickerQueueItem | null;
  setQuery: (value: string) => void;
  reload: () => void;
  loadMore: () => void;
  select: (item: StickerQueueItem) => void;
  closeSelected: () => void;
  remove: (deviceId: string) => void;
  updateCopies: (deviceId: string, copies: number) => void;
  startPrint: () => void;
  clearQueue: () => void;
  dismissNotice: () => void;
};

export const StickerPrintingContext =
  createContext<StickerPrintingContextValue | null>(null);
