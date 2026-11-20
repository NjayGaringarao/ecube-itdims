import type { DeviceType } from "@/features/devices/lib/types";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { csvDocument } from "@/features/shared/utils/csv";
import type { BundleExportRecord } from "./export-contract";

const columns = [
  { header: "Machine", type: "MACHINE" },
  { header: "Keyboard", type: "KEYBOARD" },
  { header: "Mouse", type: "MOUSE" },
  { header: "Headset", type: "HEADSET" },
  { header: "Power Supply", type: "PSU" },
  { header: "Webcam", type: "WEBCAM" },
  { header: "Chairs", type: "CHAIR" },
] as const satisfies ReadonlyArray<{ header: string; type: DeviceType }>;

const dedicatedTypes = new Set<DeviceType>(columns.map(({ type }) => type));

const compare = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;

export function bundlesCsv(records: BundleExportRecord[]) {
  const header = [
    "Bundle Name",
    "(User ID) User Name",
    ...columns.map(({ header }) => header),
    "Others",
  ];
  const rows = [...records]
    .sort(
      (left, right) =>
        compare(left.name.toLowerCase(), right.name.toLowerCase()) ||
        compare(left.name, right.name) ||
        compare(left.id, right.id),
    )
    .map((record) => {
      const users = [...record.users]
        .sort((left, right) => compare(left.id, right.id))
        .map((user) => `(${user.id}) ${user.name}`)
        .join("; ");
      const devices = [...record.devices].sort(
        (left, right) =>
          compare(left.type, right.type) || compare(left.id, right.id),
      );
      const dedicated = columns.map(({ type }) =>
        devices
          .filter((device) => device.type === type)
          .map((device) => device.id)
          .join("; "),
      );
      const others = devices
        .filter((device) => !dedicatedTypes.has(device.type))
        .map((device) => `${enumLabel(device.type)}: ${device.id}`)
        .join("; ");

      return [record.name, users, ...dedicated, others];
    });

  return csvDocument([header, ...rows]);
}
