import { uuidPattern } from "@/constants/regex";
import {
  deviceTypes,
  conditionTypes,
  deviceStatuses,
} from "@/features/devices/constant/devices";
import { deploymentTypes } from "@/features/deployment/constant/deployment";
import type { BundleRoomMap, DashboardBorrow, DashboardDevice, MyBundle } from "./types";

export type DashboardFailure = {
  ok: false;
  code: "access" | "role-changed" | "invalid" | "read";
  error: string;
};
export type DashboardResult<T> =
  | { ok: true; authId: string; data: T }
  | DashboardFailure;
export type DashboardPage<T> = { items: T[]; next: string | null };
export type AvailableDevicesQuery = {
  type: DashboardDevice["type"];
  query: string;
  after?: string;
};
export type MyBundlesQuery = { after?: string };

export const validAvailableDevicesQuery = (input: AvailableDevicesQuery) =>
  !!input &&
  typeof input === "object" &&
  !Array.isArray(input) &&
  Object.keys(input).every((key) => ["type", "query", "after"].includes(key)) &&
  deviceTypes.includes(input.type) &&
  typeof input.query === "string" &&
  input.query.length <= 120 &&
  (input.after === undefined ||
    (typeof input.after === "string" &&
      !!input.after.trim() &&
      input.after.length <= 120));

export const validMyBundlesQuery = (input: MyBundlesQuery) =>
  !!input &&
  typeof input === "object" &&
  !Array.isArray(input) &&
  Object.keys(input).every((key) => key === "after") &&
  (input.after === undefined ||
    (typeof input.after === "string" && uuidPattern.test(input.after)));

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid dashboard record");
  return value as Record<string, unknown>;
};
const text = (value: unknown): string => {
  if (typeof value !== "string") throw new Error("Invalid dashboard text");
  return value;
};
const nullableText = (value: unknown) => (value === null ? null : text(value));

export const dashboardDevice = (value: unknown): DashboardDevice => {
  const row = record(value);
  const type = deviceTypes.find((item) => item === row.type);
  const condition = conditionTypes.find((item) => item === row.condition);
  const status = deviceStatuses.find((item) => item === row.status);
  if (!type || !condition || !status)
    throw new Error("Invalid dashboard device");
  return {
    id: text(row.id),
    type,
    condition,
    status,
    brand: nullableText(row.brand),
    model: nullableText(row.model),
    serial_no: nullableText(row.serial_no),
    remarks: nullableText(row.remarks),
  };
};

function dashboardBorrows(value: unknown): DashboardBorrow[] {
  if (!Array.isArray(value)) throw new Error("Invalid bundle borrows");
  return value.map((input) => {
    const row = record(input);
    return { device: dashboardDevice(row.device), counterpart: nullableText(row.counterpart) };
  });
}

export const myBundle = (value: unknown): MyBundle => {
  const row = record(value);
  if (!Array.isArray(row.devices)) throw new Error("Invalid bundle devices");
  let deployment: MyBundle["deployment"] = null;
  if (row.deployment !== null) {
    const placed = record(row.deployment);
    if (
      (placed.type !== "WORKSTATION" && placed.type !== "NETWORK") ||
      typeof placed.coordinate_x !== "number" ||
      !Number.isInteger(placed.coordinate_x) ||
      typeof placed.coordinate_y !== "number" ||
      !Number.isInteger(placed.coordinate_y)
    )
      throw new Error("Invalid bundle deployment");
    deployment = {
      id: text(placed.id),
      name: text(placed.name),
      type: placed.type,
      room_name: text(placed.room_name),
      coordinate_x: placed.coordinate_x,
      coordinate_y: placed.coordinate_y,
    };
  }
  return {
    id: text(row.id),
    name: text(row.name),
    devices: row.devices.map(dashboardDevice),
    borrowedIn: dashboardBorrows(row.borrowed_in),
    borrowedOut: dashboardBorrows(row.borrowed_out),
    deployment,
  };
};

export const bundleRoomMap = (value: unknown): BundleRoomMap => {
  const row = record(value);
  const room = record(row.room);
  const selected = record(row.selected);
  const coordinate = (input: unknown) => {
    if (typeof input !== "number" || !Number.isSafeInteger(input))
      throw new Error("Invalid map coordinate");
    return input;
  };
  const identifier = (input: unknown) => {
    const id = text(input);
    if (!uuidPattern.test(id)) throw new Error("Invalid map identifier");
    return id;
  };
  if (!Array.isArray(row.placements)) throw new Error("Invalid room placements");
  const placements = row.placements.map((input) => {
    const placement = record(input);
    const type = deploymentTypes.find((item) => item === placement.type);
    if (!type) throw new Error("Invalid placement type");
    const label = record(placement.label);
    const x = coordinate(placement.coordinate_x);
    const y = coordinate(placement.coordinate_y);
    return {
      id: `${x},${y}`,
      type,
      coordinate_x: x,
      coordinate_y: y,
      label: {
        bundle: text(label.bundle),
        deployment: text(label.deployment),
        members: text(label.members),
      },
    };
  });
  const x = coordinate(selected.x);
  const y = coordinate(selected.y);
  if (!placements.some((placement) => placement.coordinate_x === x && placement.coordinate_y === y))
    throw new Error("Highlighted placement missing from room");
  return {
    room: { id: identifier(room.id), name: text(room.name) },
    selected: { id: identifier(selected.id), x, y },
    placements,
  };
};
