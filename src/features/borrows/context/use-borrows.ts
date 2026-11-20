"use client";

import { useContext } from "react";
import { BorrowContext } from "./borrow-context";

export function useBorrows() {
  const context = useContext(BorrowContext);
  if (!context) throw new Error("BorrowProvider is required");
  return context;
}
