// Supported event types, independent of which records are currently loaded.
export const systemLogTypes = [
  "USER_CREATED",
  "USER_UPDATED",
  "USER_DISABLED",
  "DEVICE_CREATED",
  "DEVICE_UPDATED",
  "DEVICE_STATUS_CHANGED",
  "DEVICE_DELETED",
  "BORROW_CREATED",
  "BORROW_RESOLVED",
  "BUNDLE_CREATED",
  "BUNDLE_UPDATED",
  "BUNDLE_DELETED",
  "DEPLOYMENT_CREATED",
  "DEPLOYMENT_UPDATED",
  "DEPLOYMENT_DELETED",
  "STICKER_BATCH_PRINTED",
] as const;
