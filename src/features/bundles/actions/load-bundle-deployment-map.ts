"use server";

import { uuidPattern } from "@/constants/regex";
import { roomMapPlacements } from "@/features/deployment/lib/room-map-placements";
import { readInventory } from "@/features/shared/lib/server/inventory";

export async function loadBundleDeploymentMap(bundleId: string) {
  if (typeof bundleId !== "string" || !uuidPattern.test(bundleId)) {
    return { ok: false, error: "Invalid bundle." } as const;
  }

  const result = await readInventory();
  if (!result.ok) return result;

  const { state } = result;
  const bundle = state.bundles.find((item) => item.id === bundleId);
  const deployment = state.deployments.find(
    (item) => item.id === bundle?.deployment_id,
  );
  const room = state.rooms.find((item) => item.id === deployment?.room_id);
  if (!deployment || !room) return { ok: true, data: null } as const;

  return {
    ok: true,
    data: {
      room,
      focusCells: [
        {
          cell: {
            x: deployment.coordinate_x,
            y: deployment.coordinate_y,
          },
          label: bundle?.name ?? deployment.name,
        },
      ],
      placements: roomMapPlacements(state, room.id),
    },
  } as const;
}
