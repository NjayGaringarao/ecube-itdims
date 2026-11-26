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
  "SYSTEM_RESTORED",
  "STICKER_BATCH_PRINTED",
  "SYSTEM_LOGS_EXPORTED",
  "DEVICES_EXPORTED",
  "BUNDLES_EXPORTED",
  "APPLICATION_BACKED_UP",
] as const;

export type SystemLogType = (typeof systemLogTypes)[number];

export const systemLogCategories = [
  { value: "users", label: "User" },
  { value: "devices", label: "Device" },
  { value: "borrows", label: "Borrow" },
  { value: "bundles", label: "Bundling" },
  { value: "deployments", label: "Deployment" },
  { value: "maintenance", label: "Maintenance" },
  { value: "exports", label: "Exports" },
] as const;

export type SystemLogCategory = (typeof systemLogCategories)[number]["value"];

export const systemLogCategoryTypes: Record<
  SystemLogCategory,
  readonly SystemLogType[]
> = {
  users: ["USER_CREATED", "USER_UPDATED", "USER_DISABLED"],
  devices: [
    "DEVICE_CREATED",
    "DEVICE_UPDATED",
    "DEVICE_STATUS_CHANGED",
    "DEVICE_DELETED",
  ],
  borrows: ["BORROW_CREATED", "BORROW_RESOLVED"],
  bundles: ["BUNDLE_CREATED", "BUNDLE_UPDATED", "BUNDLE_DELETED"],
  deployments: [
    "DEPLOYMENT_CREATED",
    "DEPLOYMENT_UPDATED",
    "DEPLOYMENT_DELETED",
  ],
  maintenance: ["SYSTEM_RESTORED"],
  exports: [
    "STICKER_BATCH_PRINTED",
    "SYSTEM_LOGS_EXPORTED",
    "DEVICES_EXPORTED",
    "BUNDLES_EXPORTED",
    "APPLICATION_BACKED_UP",
  ],
};

export const isSystemLogCategory = (
  value: unknown,
): value is SystemLogCategory =>
  typeof value === "string" &&
  systemLogCategories.some((category) => category.value === value);

export const systemLogCategoryLabel = (value: string) =>
  value === "all"
    ? "All activities"
    : systemLogCategories.find((category) => category.value === value)?.label ??
      null;
