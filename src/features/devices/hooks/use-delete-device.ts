"use client";

import { deleteDevice } from "../actions/delete-device";
import type { Device } from "../lib/types";
import { useDeviceAction } from "./use-device-action";

export const useDeleteDevice = (onDeleted: () => void) =>
  useDeviceAction<Device>(
    (original) => deleteDevice(original.id, original),
    onDeleted,
  );
