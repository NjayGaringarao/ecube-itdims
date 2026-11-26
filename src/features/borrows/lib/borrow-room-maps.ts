import type { DeploymentState } from "@/features/deployment/lib/deployment-state";
import type { Room } from "@/features/deployment/lib/types";
import type { ActiveBorrowRecord, BorrowMapFocus } from "./types";

export const BORROW_MAP_COLORS = {
  origin: "#6368f7",
  receiving: "#f7cc63",
} as const;

type RoomFocuses = {
  room: Room;
  focusCells: BorrowMapFocus[];
};

export function groupBorrowTargetsByRoom(
  borrow: ActiveBorrowRecord,
  state: DeploymentState,
): RoomFocuses[] {
  const roomFocuses = new Map<string, RoomFocuses>();
  const targets = [
    {
      bundleId: borrow.source_bundle_id,
      label: "Origin",
      color: BORROW_MAP_COLORS.origin,
    },
    {
      bundleId: borrow.receiving_bundle_id,
      label: "Receiving",
      color: BORROW_MAP_COLORS.receiving,
    },
  ];

  for (const target of targets) {
    if (!target.bundleId) continue;
    const bundle = state.bundles.find((item) => item.id === target.bundleId);
    if (!bundle?.deployment_id) continue;
    const deployment = state.deployments.find((item) => item.id === bundle.deployment_id);
    if (!deployment) continue;
    const room = state.rooms.find((item) => item.id === deployment.room_id);
    if (!room) continue;

    let roomFocus = roomFocuses.get(room.id);
    if (!roomFocus) {
      roomFocus = { room, focusCells: [] };
      roomFocuses.set(room.id, roomFocus);
    }
    roomFocus.focusCells.push({
      cell: {
        x: deployment.coordinate_x,
        y: deployment.coordinate_y,
      },
      color: target.color,
      label: `${target.label}: ${bundle.name}`,
    });
  }

  return [...roomFocuses.values()];
}
