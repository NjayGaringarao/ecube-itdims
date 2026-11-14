"use client";

import { useContext } from "react";
import { BundlesContext } from "./bundles-context";

export function useBundles() {
  const context = useContext(BundlesContext);
  if (!context) throw new Error("useBundles must be used within BundlesProvider.");
  return context;
}
