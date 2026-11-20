"use client";

import { createContext } from "react";
import type { ActiveBorrowDevice, BorrowDevice, BorrowWorkspace } from "../lib/types";

export type BorrowContextValue = {
  workspace: BorrowWorkspace | null;
  source: string | null | undefined;
  chooseSource: (source: string | null | undefined) => void;
  devices: BorrowDevice[];
  chooseDevice: (device: BorrowDevice) => void;
  receiver: string;
  setReceiver: (id: string) => void;
  removeDevice: (id: string) => void;
  pending: boolean;
  uncertain: boolean;
  error: string;
  notice: string;
  dismissError: () => void;
  dismissNotice: () => void;
  create: () => Promise<boolean>;
  discardDraft: () => void;
  resolve: (device: ActiveBorrowDevice) => Promise<boolean>;
  reload: () => void;
};

export const BorrowContext = createContext<BorrowContextValue | null>(null);
