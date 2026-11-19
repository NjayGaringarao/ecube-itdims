"use client";

import { createDevice } from "../actions/create-device";
import { updateDevice } from "../actions/update-device";
import type { DeviceInput } from "../lib/contracts";
import type { Device, DeviceWithBundle } from "../lib/types";
import { useDeviceAction } from "./use-device-action";

type SaveDeviceInput = { values: DeviceInput; original: Device | null };

export const useSaveDevice = (
  onSaved: (device: DeviceWithBundle, creating: boolean) => void,
) =>
  useDeviceAction<SaveDeviceInput>(
    ({ values, original }) =>
      original
        ? updateDevice(original.id, values, original)
        : createDevice(values),
    (result, { original }) => {
      if (result.device) onSaved(result.device, original === null);
    },
  );
