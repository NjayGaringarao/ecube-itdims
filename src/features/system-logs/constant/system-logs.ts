// Supported event types, independent of which records are currently loaded.
export const systemLogTypes = [
  "USER_CREATED",
  "USER_UPDATED",
  "USER_DISABLED",
  "DEVICE_CREATED",
  "DEVICE_UPDATED",
  "DEVICE_STATUS_CHANGED",
  "BUNDLE_CREATED",
  "BUNDLE_UPDATED",
  "BUNDLE_DELETED",
] as const;
