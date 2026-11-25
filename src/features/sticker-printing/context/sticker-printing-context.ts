"use client";

import { createContext } from "react";
import type { PrintCandidate } from "../lib/types";

export type StickerPrintingContextValue = {
  items: PrintCandidate[];
  total: number;
  query: string;
  isLoading: boolean;
  isPending: boolean;
  removingId: string | null;
  error: string;
  notice: string;
  selected: PrintCandidate | null;
  setQuery: (value: string) => void;
  reload: () => void;
  select: (item: PrintCandidate) => void;
  closeSelected: () => void;
  remove: (deviceId: string) => void;
  updateCopies: (deviceId: string, copies: number) => void;
  startPrint: () => void;
  clearCandidates: () => void;
  dismissNotice: () => void;
};

export const StickerPrintingContext =
  createContext<StickerPrintingContextValue | null>(null);
