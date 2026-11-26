"use server";

import {
  inventoryManager,
  readInventory,
} from "@/features/shared/lib/server/inventory";
import { createClient } from "@/lib/supabase/server";
import { roomMapPlacements } from "@/features/deployment/lib/room-map-placements";
import { accessFailure } from "../lib/server/action-helpers";
import { groupBorrowTargetsByRoom } from "../lib/borrow-room-maps";
import { activeBorrows } from "../lib/contracts";
import type { ActiveBorrow, BorrowFailure } from "../lib/types";

const mapFailure = "Unable to load deployment maps. Retry to reload them.";

export async function searchActiveBorrow(): Promise<BorrowFailure | { ok: true; data: ActiveBorrow[] }> {
  try {
    if (!(await inventoryManager())) return accessFailure;
    const client = await createClient();
    const { data, error } = await client.rpc("search_active_borrow");
    if (error || data === null)
      return { ok: false, error: "Unable to load borrowing details. Please retry." };
    const borrows = activeBorrows(data);
    if (!borrows.length) return { ok: true, data: [] };

    try {
      const inventory = await readInventory();
      if (!inventory.ok) {
        return {
          ok: true,
          data: borrows.map((borrow) => ({
            ...borrow,
            maps: [],
            mapError: mapFailure,
          })),
        };
      }

      const groupedBorrows = borrows.map((borrow) => {
        try {
          return {
            borrow,
            rooms: groupBorrowTargetsByRoom(borrow, inventory.state),
            mapError: null,
          };
        } catch {
          return { borrow, rooms: [], mapError: mapFailure };
        }
      });
      const placementsByRoom = new Map<
        string,
        ReturnType<typeof roomMapPlacements>
      >();
      const failedRooms = new Set<string>();
      for (const { rooms } of groupedBorrows) {
        for (const { room } of rooms) {
          if (!placementsByRoom.has(room.id)) {
            try {
              placementsByRoom.set(
                room.id,
                roomMapPlacements(inventory.state, room.id),
              );
            } catch {
              failedRooms.add(room.id);
            }
          }
        }
      }
      return {
        ok: true,
        data: groupedBorrows.map(({ borrow, rooms, mapError }) => {
          const maps = [];
          let error = mapError;
          for (const { room, focusCells } of rooms) {
            if (failedRooms.has(room.id)) {
              error = mapFailure;
              break;
            }
            const placements = placementsByRoom.get(room.id);
            if (!placements) {
              error = mapFailure;
              break;
            }
            maps.push({ room, focusCells, placements });
          }
          return {
            ...borrow,
            maps: error ? [] : maps,
            mapError: error,
          };
        }),
      };
    } catch {
      return {
        ok: true,
        data: borrows.map((borrow) => ({
          ...borrow,
          maps: [],
          mapError: mapFailure,
        })),
      };
    }
  } catch {
    return { ok: false, error: "Unable to load borrowing details. Please retry." };
  }
}
