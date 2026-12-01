"use client";

import { useCallback, useState } from "react";
import type { Cell } from "@/features/deployment/lib/types";
import type { PlacementDraft } from "../deployment-context";

export const createEmptyPlacementDraft = (): PlacementDraft => ({
  id: "",
  name: "",
  deployment_id: null,
  user_ids: [],
  device_ids: [],
  error: "",
  deploymentName: "",
  deploymentType: "WORKSTATION",
});

export const useDeploymentUI = () => {
  const [selectedCell, setSelectedCell] = useState<Cell | null>(null);
  const [selectedDeploymentId, setSelectedDeploymentId] = useState<
    string | null
  >(null);
  const [placementDraft, setPlacementDraft] =
    useState<PlacementDraft>(createEmptyPlacementDraft);
  const [isRemoveDeploymentDialogOpen, setIsRemoveDeploymentDialogOpen] =
    useState(false);
  const [isUserPickerOpen, setIsUserPickerOpen] = useState(false);
  const [isDevicePickerOpen, setIsDevicePickerOpen] = useState(false);
  const [userPickerSearchQuery, setUserPickerSearchQuery] = useState("");
  const [devicePickerSearchQuery, setDevicePickerSearchQuery] = useState("");
  const [devicePickerTypeFilter, setDevicePickerTypeFilter] = useState("all");
  const [isBundlePickerOpen, setIsBundlePickerOpen] = useState(false);
  const [bundlePickerSearchQuery, setBundlePickerSearchQuery] = useState("");

  const closeDeploymentEditor = useCallback(() => {
    setSelectedCell(null);
    setSelectedDeploymentId(null);
    setPlacementDraft(createEmptyPlacementDraft());
    setIsRemoveDeploymentDialogOpen(false);
    setIsUserPickerOpen(false);
    setIsDevicePickerOpen(false);
    setUserPickerSearchQuery("");
    setDevicePickerSearchQuery("");
    setDevicePickerTypeFilter("all");
    setBundlePickerSearchQuery("");
    setIsBundlePickerOpen(false);
  }, []);

  const updatePlacementDraft = useCallback(
    (values: Partial<PlacementDraft>) => {
      setPlacementDraft((current) => ({ ...current, ...values }));
    },
    [],
  );

  const setPlacementDraftError = useCallback((error: string) => {
    setPlacementDraft((current) => ({ ...current, error }));
  }, []);

  return {
    selectedCell,
    setSelectedCell,
    selectedDeploymentId,
    setSelectedDeploymentId,
    placementDraft,
    setPlacementDraft,
    updatePlacementDraft,
    setPlacementDraftError,
    isRemoveDeploymentDialogOpen,
    setIsRemoveDeploymentDialogOpen,
    isUserPickerOpen,
    setIsUserPickerOpen,
    isDevicePickerOpen,
    setIsDevicePickerOpen,
    userPickerSearchQuery,
    setUserPickerSearchQuery,
    devicePickerSearchQuery,
    setDevicePickerSearchQuery,
    devicePickerTypeFilter,
    setDevicePickerTypeFilter,
    isBundlePickerOpen,
    setIsBundlePickerOpen,
    bundlePickerSearchQuery,
    setBundlePickerSearchQuery,
    closeDeploymentEditor,
  };
};
