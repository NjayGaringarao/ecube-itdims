import { enumLabel } from "@/features/shared/utils/enum-label";
import { systemLogCategoryLabel } from "../constant/system-logs";
import type { LogMetadataValue, SystemLog } from "./types";

type Metadata = Record<string, LogMetadataValue>;
type Change = { old: LogMetadataValue; new: LogMetadataValue };
type Snapshot = Record<string, LogMetadataValue>;

export type InterpretedSystemLog = {
  summary: string;
  details: string[];
  actor: string;
  source: string;
  targetId: string | null;
  operationId: string | null;
  complete: boolean;
};

const sourceLabels: Record<string, string> = {
  me: "My Profile",
  "users-management": "Users management",
  "devices-management": "Devices management",
  "bundles-management": "Bundles management",
  "borrow-management": "Borrow management",
  "deployment-management": "Deployment management",
  "system-logs-export": "System Logs export",
  "devices-export": "Devices export",
  "bundles-export": "Bundles export",
  "application-backup": "Application backup process",
  "sticker-printing": "Sticker printing",
  "initial-provisioning": "Initial provisioning process",
  "application-restore": "Application restore process",
  authenticated: "Authenticated application request",
  "service-role": "System service",
  "manual-sql": "Manual database operation",
};

const isRecord = (value: LogMetadataValue | undefined): value is Metadata =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: LogMetadataValue | undefined) =>
  typeof value === "string" && value ? value : null;

const record = (value: LogMetadataValue | undefined) =>
  isRecord(value) ? value : null;

const change = (value: LogMetadataValue | undefined): Change | null => {
  const item = record(value);
  return item && "old" in item && "new" in item
    ? { old: item.old, new: item.new }
    : null;
};

const quote = (value: string) => `“${value}”`;
const id = (value: string) => value;

const namedId = (name: string | null, identifier: string | null) =>
  name && identifier
    ? `${name} (${id(identifier)})`
    : name ?? (identifier ? id(identifier) : "Unknown user");

const readable = (value: LogMetadataValue) => {
  if (value === null) return "None";
  if (typeof value === "string") return enumLabel(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  return JSON.stringify(value);
};

const joinNames = (items: string[]) => {
  if (items.length < 2) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
};

const actorDetails = (metadata: Metadata) => {
  const actorId = text(metadata.actor_id);
  const actorName = text(metadata.actor_name);
  const sourceValue = text(metadata.source) ?? "unknown";
  const source = sourceLabels[sourceValue] ?? enumLabel(sourceValue);
  const actor = actorId
    ? namedId(actorName, actorId)
    : sourceLabels[sourceValue]
      ? `the ${sourceLabels[sourceValue].toLowerCase()}`
      : "an unknown system operation";
  return { actor, source };
};

const changedValue = (field: string, item: Change) => {
  const oldValue = readable(item.old);
  const newValue = readable(item.new);
  return `${field} changed from ${quote(oldValue)} to ${quote(newValue)}.`;
};

const profileChanges = (metadata: Metadata) => {
  const changes = record(metadata.changes);
  if (!changes) return [];
  const details: string[] = [];
  const name = change(changes.name);
  const role = change(changes.role);
  const status = change(changes.status);
  const picture = change(changes.picture_file_id);
  if (name) details.push(changedValue("Name", name));
  if (role)
    details.push(
      `Role changed from ${readable(role.old)} to ${readable(role.new)}.`,
    );
  if (status)
    details.push(
      `Status changed from ${readable(status.old)} to ${readable(status.new)}.`,
    );
  if (picture) {
    if (picture.old === picture.new) return details;
    if (picture.old === null && picture.new !== null)
      details.push("Profile picture was added.");
    else if (picture.old !== null && picture.new === null)
      details.push("Profile picture was removed.");
    else details.push("Profile picture was replaced.");
  }
  return details;
};

const deviceChanges = (
  metadata: Metadata,
  creating = false,
  deleting = false,
) => {
  const changes = record(metadata.changes);
  if (!changes) return [];
  const labels: Record<string, string> = {
    type: "Type",
    brand: "Brand",
    model: "Model",
    serial_no: "Serial number",
    remarks: "Remarks",
    condition: "Condition",
    status: "Status",
  };
  const details: string[] = [];
  Object.entries(labels).forEach(([key, label]) => {
    const item = change(changes[key]);
    if (!item) return;
    if (creating || deleting) {
      const value = deleting ? item.old : item.new;
      if (value !== null) details.push(`${label}: ${readable(value)}.`);
    } else if (item.new === null) details.push(`${label} was cleared.`);
    else details.push(changedValue(label, item));
  });
  const bundle = change(changes.bundle_id);
  if (bundle) {
    const oldBundle = typeof bundle.old === "string" ? bundle.old : null;
    const newBundle = typeof bundle.new === "string" ? bundle.new : null;
    if (!oldBundle && newBundle)
      details.push(`Assigned to bundle ${id(newBundle)}.`);
    else if (oldBundle && !newBundle)
      details.push(`Removed from bundle ${id(oldBundle)}.`);
    else if (oldBundle && newBundle)
      details.push(`Moved from bundle ${id(oldBundle)} to ${id(newBundle)}.`);
  }
  return details;
};

type BundleMember = { userId: string | null; userName: string | null };
type BundleInfo = {
  id: string | null;
  name: string | null;
  members: BundleMember[];
};

const bundleInfo = (value: LogMetadataValue | undefined): BundleInfo | null => {
  const item = record(value);
  if (!item) return null;
  const members = Array.isArray(item.members)
    ? item.members.flatMap((member) => {
        const entry = record(member);
        return entry
          ? [{ userId: text(entry.user_id), userName: text(entry.user_name) }]
          : [];
      })
    : [];
  return { id: text(item.id), name: text(item.name), members };
};

const bundleParty = (bundle: BundleInfo | null, role: "source" | "receiver") => {
  if (!bundle) return role === "source" ? "unallocated inventory" : "unknown bundle";
  const memberNames = bundle.members.map((member) =>
    member.userName ?? member.userId ?? "Unknown user",
  );
  const bundleLabel = bundle.name ?? bundle.id;
  if (memberNames.length && bundleLabel)
    return `${joinNames(memberNames)} (${id(bundleLabel)})`;
  if (bundleLabel) return `bundle ${quote(bundleLabel)}`;
  return "unknown bundle";
};

const snapshot = (value: LogMetadataValue | undefined): Snapshot | null =>
  record(value);

const snapshotUsers = (value: LogMetadataValue | undefined) =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        const user = record(item);
        if (!user) return [];
        const userId = text(user.user_id);
        const userName = text(user.user_name);
        return userId ? [{ id: userId, name: userName }] : [];
      })
    : [];

const snapshotDevices = (value: LogMetadataValue | undefined) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const listDetail = (label: string, values: string[]) =>
  `${label}: ${joinNames(values.map(id))}.`;

const bundleDetails = (oldValue: Snapshot | null, newValue: Snapshot | null) => {
  const details: string[] = [];
  const oldName = text(oldValue?.name);
  const newName = text(newValue?.name);
  if (oldName && newName && oldName !== newName)
    details.push(`Renamed from ${quote(oldName)} to ${quote(newName)}.`);

  const oldUsers = snapshotUsers(oldValue?.users);
  const newUsers = snapshotUsers(newValue?.users);
  const oldUserIds = new Set(oldUsers.map((user) => user.id));
  const newUserIds = new Set(newUsers.map((user) => user.id));
  newUsers
    .filter((user) => !oldUserIds.has(user.id))
    .forEach((user) => details.push(`Added ${namedId(user.name, user.id)}.`));
  oldUsers
    .filter((user) => !newUserIds.has(user.id))
    .forEach((user) => details.push(`Removed ${namedId(user.name, user.id)}.`));

  const oldDevices = snapshotDevices(oldValue?.devices);
  const newDevices = snapshotDevices(newValue?.devices);
  const oldDeviceIds = new Set(oldDevices);
  const newDeviceIds = new Set(newDevices);
  const added = newDevices.filter((device) => !oldDeviceIds.has(device));
  const removed = oldDevices.filter((device) => !newDeviceIds.has(device));
  if (added.length) details.push(listDetail("Added devices", added));
  if (removed.length) details.push(listDetail("Removed devices", removed));

  const oldDeployment = text(oldValue?.deployment_id);
  const newDeployment = text(newValue?.deployment_id);
  if (!oldDeployment && newDeployment)
    details.push(`Deployed to deployment ${id(newDeployment)}.`);
  else if (oldDeployment && !newDeployment)
    details.push(`Removed from deployment ${id(oldDeployment)}.`);
  else if (oldDeployment && newDeployment && oldDeployment !== newDeployment)
    details.push(
      `Moved from deployment ${id(oldDeployment)} to ${id(newDeployment)}.`,
    );
  return details;
};

const deploymentPlace = (value: Snapshot | null) => {
  if (!value) return null;
  const room = text(value.room_name) ?? (text(value.room_id) ? `room ${id(text(value.room_id)!)}` : null);
  const x = typeof value.coordinate_x === "number" ? value.coordinate_x : null;
  const y = typeof value.coordinate_y === "number" ? value.coordinate_y : null;
  return room && x !== null && y !== null ? { room, x, y } : null;
};

export function interpretSystemLog(log: SystemLog): InterpretedSystemLog {
  const metadata = log.metadata;
  const { actor, source } = actorDetails(metadata);
  const operationId = text(metadata.operation_id);
  let targetId: string | null = null;
  let summary = log.title;
  let details: string[] = [];
  let complete = true;

  if (log.type === "SYSTEM_RESTORED") {
    const counts = record(metadata.counts);
    const entityCounts = [
      ["users", "user", "users"],
      ["devices", "device", "devices"],
      ["bundles", "bundle", "bundles"],
      ["deployments", "deployment", "deployments"],
    ] as const;
    const parsedCounts = entityCounts.map(([key, singular, plural]) => {
      const count = counts?.[key];
      return [
        singular,
        plural,
        typeof count === "number" && Number.isInteger(count) && count >= 0
          ? count
          : null,
      ] as const;
    });
    complete = parsedCounts.every(([, , count]) => count !== null);
    summary = complete
      ? `The application restore process reconstructed ${parsedCounts
          .map(([singular, plural, count]) => `${count} ${count === 1 ? singular : plural}`)
          .join(", ")}.`
      : "An application restore was recorded.";
    details = parsedCounts
      .filter(([, , count]) => count !== null)
      .map(([singular, plural, count]) => `${count} ${count === 1 ? singular : plural}.`);
    const activeBorrows = counts?.active_device_borrows;
    if (
      typeof activeBorrows === "number" &&
      Number.isInteger(activeBorrows) &&
      activeBorrows >= 0
    )
      details.push(
        `${activeBorrows} active ${activeBorrows === 1 ? "borrow" : "borrows"} reconstructed.`,
      );
    const memberships = counts?.memberships;
    const assignments = counts?.device_assignments;
    if (typeof memberships === "number" && Number.isInteger(memberships) && memberships >= 0)
      details.push(`${memberships} ${memberships === 1 ? "user membership" : "user memberships"}.`);
    if (typeof assignments === "number" && Number.isInteger(assignments) && assignments >= 0)
      details.push(`${assignments} ${assignments === 1 ? "device assignment" : "device assignments"}.`);
    const fingerprint = text(metadata.package_fingerprint);
    if (fingerprint) details.push(`Package fingerprint: ${fingerprint}.`);
  } else if (log.type.startsWith("USER_")) {
    targetId = text(metadata.user_id);
    const userName = text(metadata.user_name);
    const user = namedId(userName, targetId);
    if (!targetId) complete = false;
    if (log.type === "USER_CREATED") {
      const changes = record(metadata.changes);
      const role = change(changes?.role)?.new;
      const status = change(changes?.status)?.new;
      summary = `${user} was created by ${actor}${role ? ` with the role ${readable(role)}` : ""}${status ? ` and status ${readable(status)}` : ""}.`;
      details = profileChanges(metadata).filter(
        (item) => !item.startsWith("Name changed") && !item.startsWith("Role changed") && !item.startsWith("Status changed"),
      );
    } else if (text(metadata.stage) === "credentials") {
      const kind = text(metadata.kind);
      if (text(metadata.actor_id) === targetId)
        summary = `${user} changed ${kind === "password" ? "their password" : kind === "username" ? "their username" : "their username and password"}.`;
      else
        summary = `${actor} updated the ${kind === "password" ? "password" : kind === "username" ? "username" : kind === "username_and_password" ? "username and password" : "credentials"} of ${user}.`;
    } else {
      summary = `${user} was updated by ${actor}.`;
      details = profileChanges(metadata);
    }
  } else if (log.type.startsWith("DEVICE_")) {
    targetId = text(metadata.device_id);
    const device = targetId ? `Device ${id(targetId)}` : "A device";
    if (!targetId) complete = false;
    if (log.type === "DEVICE_CREATED") {
      summary = `${device} was created by ${actor}.`;
      details = deviceChanges(metadata, true);
    } else if (log.type === "DEVICE_DELETED") {
      summary = `${device} was deleted by ${actor}.`;
      details = deviceChanges(metadata, false, true);
    } else {
      summary = `${device} was updated by ${actor}.`;
      details = deviceChanges(metadata);
    }
  } else if (log.type.startsWith("BORROW_")) {
    targetId = text(metadata.borrow_id);
    const deviceId = text(metadata.device_id);
    const deviceSnapshot = record(metadata.device);
    const sourceBundle = bundleInfo(metadata.source_bundle);
    const receiverBundle = bundleInfo(metadata.receiving_bundle);
    const sourceParty = bundleParty(sourceBundle, "source");
    const receiverParty = bundleParty(receiverBundle, "receiver");
    const device = deviceId ? `Device ${id(deviceId)}` : "A device";
    summary =
      log.type === "BORROW_CREATED"
        ? `${device} was borrowed by ${receiverParty} from ${sourceParty}.`
        : `${device} was returned by ${receiverParty} to ${sourceParty}.`;
    details = [`Recorded by ${actor} through ${source}.`];
    if (deviceSnapshot) {
      const attributes = [
        ["Type", text(deviceSnapshot.type)],
        ["Brand", text(deviceSnapshot.brand)],
        ["Model", text(deviceSnapshot.model)],
        ["Serial number", text(deviceSnapshot.serial_no)],
        ["Remarks", text(deviceSnapshot.remarks)],
        ["Condition", text(deviceSnapshot.condition)],
        ["Status", text(deviceSnapshot.status)],
      ];
      details.push(
        ...attributes
          .filter(([, value]) => value)
          .map(([label, value]) => `${label}: ${readable(value!)}.`),
      );
    }
    complete = !!deviceId && !!receiverBundle;
  } else if (log.type.startsWith("BUNDLE_")) {
    targetId = text(metadata.bundle_id);
    const oldValue = snapshot(metadata.old);
    const newValue = snapshot(metadata.new);
    const name = text(newValue?.name) ?? text(oldValue?.name);
    const bundle = name ? `Bundle ${quote(name)}` : targetId ? `Bundle ${id(targetId)}` : "A bundle";
    if (!targetId || !name) complete = false;
    if (log.type === "BUNDLE_CREATED") {
      const users = snapshotUsers(newValue?.users).length;
      const devices = snapshotDevices(newValue?.devices).length;
      summary = `${bundle} was created by ${actor} with ${users} ${users === 1 ? "user" : "users"} and ${devices} ${devices === 1 ? "device" : "devices"}.`;
      details = bundleDetails(null, newValue);
    } else if (log.type === "BUNDLE_DELETED") {
      summary = `${bundle} was deleted by ${actor}.`;
      details = bundleDetails(oldValue, null);
    } else {
      summary = `${bundle} was updated by ${actor}.`;
      details = bundleDetails(oldValue, newValue);
    }
    const reason = text(metadata.reason);
    if (reason) details.push(`Reason: ${reason}`);
  } else if (log.type === "STICKER_BATCH_PRINTED") {
    targetId = text(metadata.batch_id);
    const deviceCount =
      typeof metadata.device_count === "number" ? metadata.device_count : null;
    const stickerCount =
      typeof metadata.sticker_count === "number" ? metadata.sticker_count : null;
    const surfaceCount =
      typeof metadata.surface_count === "number" ? metadata.surface_count : null;
    const wireCount =
      typeof metadata.wire_count === "number" ? metadata.wire_count : null;
    complete =
      !!targetId &&
      deviceCount !== null &&
      stickerCount !== null &&
      surfaceCount !== null &&
      wireCount !== null;
    summary = `${actor} printed ${stickerCount ?? "an unknown number of"} sticker ${stickerCount === 1 ? "copy" : "copies"} for ${deviceCount ?? "an unknown number of"} ${deviceCount === 1 ? "device" : "devices"}.`;
    if (surfaceCount !== null)
      details.push(`${surfaceCount} Surface ${surfaceCount === 1 ? "sticker" : "stickers"}.`);
    if (wireCount !== null)
      details.push(`${wireCount} Wire ${wireCount === 1 ? "sticker" : "stickers"}.`);
    if (targetId) details.push(`Batch ID: ${targetId}.`);
  } else if (log.type === "SYSTEM_LOGS_EXPORTED") {
    const count =
      typeof metadata.record_count === "number" &&
      Number.isInteger(metadata.record_count) &&
      metadata.record_count >= 0
        ? metadata.record_count
        : null;
    const category = text(metadata.category);
    const categoryLabel = category ? systemLogCategoryLabel(category) : null;
    const searchApplied = metadata.search_applied === true;
    complete = count !== null && !!categoryLabel;
    summary = `${actor} exported ${count ?? "an unknown number of"} system ${count === 1 ? "log" : "logs"}${categoryLabel ? ` matching ${categoryLabel}` : ""}.`;
    if (categoryLabel) details.push(`Activity filter: ${categoryLabel}.`);
    if (count !== null) details.push(`${count} ${count === 1 ? "record" : "records"} exported.`);
    if (searchApplied) details.push("A search filter was applied.");
  } else if (
    log.type === "DEVICES_EXPORTED" ||
    log.type === "BUNDLES_EXPORTED"
  ) {
    const isDevices = log.type === "DEVICES_EXPORTED";
    const count =
      typeof metadata.record_count === "number" &&
      Number.isInteger(metadata.record_count) &&
      metadata.record_count >= 0
        ? metadata.record_count
        : null;
    const filters = record(metadata.filters);
    const searchApplied = metadata.search_applied === true;
    const entity = isDevices ? "devices" : "bundles";
    complete =
      count !== null &&
      filters !== null &&
      typeof metadata.search_applied === "boolean";
    summary = `${actor} exported ${count ?? "an unknown number of"} ${entity}.`;
    if (count !== null)
      details.push(`${count} ${count === 1 ? "record" : "records"} exported.`);
    const filterDetails = isDevices
      ? [
          ["Type", text(filters?.type)],
          ["Status", text(filters?.status)],
          ["Availability", text(filters?.availability)],
        ]
      : [["Deployment", text(filters?.deploymentFilter)]];
    filterDetails.forEach(([label, value]) => {
      if (value) details.push(`${label} filter: ${readable(value)}.`);
    });
    if (searchApplied) details.push("A search filter was applied.");
  } else if (log.type === "APPLICATION_BACKED_UP") {
    const counts = record(metadata.counts);
    const omitted = record(metadata.omitted);
    const entityCounts = [
      ["users", "user", "users"],
      ["devices", "device", "devices"],
      ["bundles", "bundle", "bundles"],
      ["deployments", "deployment", "deployments"],
    ] as const;
    const parsedCounts = entityCounts.map(([key, singular, plural]) => {
      const count = counts?.[key];
      return [
        singular,
        plural,
        typeof count === "number" && Number.isInteger(count) && count >= 0
          ? count
          : null,
      ] as const;
    });
    complete =
      parsedCounts.every(([, , count]) => count !== null) &&
      !!omitted &&
      Object.values(omitted).every(
        (value) => typeof value === "number" && Number.isInteger(value) && value >= 0,
      );
    summary = "An application reconstruction backup was created.";
    details = parsedCounts
      .filter(([, , count]) => count !== null)
      .map(([singular, plural, count]) => `${count} ${count === 1 ? singular : plural}.`);
    const omittedLabels: Record<string, string> = {
      system_logs: "system logs",
      profile_pictures: "profile pictures",
      file_records: "file records",
    };
    Object.entries(omittedLabels).forEach(([key, label]) => {
      const count = omitted?.[key];
      if (typeof count === "number" && Number.isInteger(count) && count >= 0)
        details.push(`${count} ${label} omitted.`);
    });
    const activeBorrows = counts?.active_device_borrows;
    if (
      typeof activeBorrows === "number" &&
      Number.isInteger(activeBorrows) &&
      activeBorrows >= 0
    )
      details.push(`${activeBorrows} active ${activeBorrows === 1 ? "borrow" : "borrows"} included.`);
  } else if (log.type.startsWith("DEPLOYMENT_")) {
    targetId = text(metadata.deployment_id);
    const oldValue = snapshot(metadata.old);
    const newValue = snapshot(metadata.new);
    const name = text(newValue?.name) ?? text(oldValue?.name);
    const workspace = name ? `Workspace ${quote(name)}` : "A workspace";
    const oldPlace = deploymentPlace(oldValue);
    const newPlace = deploymentPlace(newValue);
    if (!targetId || !name) complete = false;
    if (log.type === "DEPLOYMENT_CREATED" && newPlace) {
      summary = `${workspace} was deployed in ${newPlace.room} at cell (${newPlace.x}, ${newPlace.y}).`;
    } else if (log.type === "DEPLOYMENT_DELETED" && oldPlace) {
      summary = `${workspace} was removed from ${oldPlace.room}, cell (${oldPlace.x}, ${oldPlace.y}).`;
    } else if (oldPlace && newPlace && (oldPlace.x !== newPlace.x || oldPlace.y !== newPlace.y || oldPlace.room !== newPlace.room)) {
      summary =
        oldPlace.room === newPlace.room
          ? `${workspace} was moved within ${newPlace.room} from cell (${oldPlace.x}, ${oldPlace.y}) to cell (${newPlace.x}, ${newPlace.y}).`
          : `${workspace} was moved from ${oldPlace.room}, cell (${oldPlace.x}, ${oldPlace.y}), to ${newPlace.room}, cell (${newPlace.x}, ${newPlace.y}).`;
    } else {
      summary = `${workspace} was updated by ${actor}.`;
      if (oldValue && newValue) {
        const oldName = text(oldValue.name);
        const newName = text(newValue.name);
        if (oldName && newName && oldName !== newName)
          details.push(`Renamed from ${quote(oldName)} to ${quote(newName)}.`);
        if (oldValue.type !== newValue.type)
          details.push(`Type changed from ${readable(oldValue.type)} to ${readable(newValue.type)}.`);
      }
    }
    const reason = text(metadata.reason);
    if (reason) details.push(`Reason: ${reason}`);
  }

  if (!complete && !details.includes("Some event details are unavailable."))
    details.push("Some event details are unavailable.");

  return { summary, details, actor, source, targetId, operationId, complete };
}
