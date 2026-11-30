"use client";

import { useEffect, useState } from "react";
import { Loading } from "@/components/ui/loading";
import { useActor } from "@/features/app-shell/context/use-actor";
import { RoomMapPreview } from "@/features/deployment/components/room-map-preview";
import { getMyBundleRoomMap } from "../actions/get-my-bundle-room-map";
import type { BundleRoomMap, MyBundle } from "../lib/types";

export const MyBundleRoomMap = ({ bundle }: { bundle: MyBundle }) => {
  const { auth_id: authId } = useActor();
  const [response, setResponse] = useState<{
    bundle: MyBundle;
    authId: string;
    map: BundleRoomMap | null;
    message?: string;
  } | null>(null);

  // Focus refresh replaces the list records, so each card reads a fresh room snapshot.
  useEffect(() => {
    let active = true;
    const read = async () => {
      try {
        const result = await getMyBundleRoomMap(bundle.id);
        if (!active) return;
        if (result.ok && result.authId === authId) {
          setResponse({ bundle, authId, map: result.data });
        } else {
          setResponse({
            bundle, authId, map: null,
            message: "Unable to load the room map. Refocus the page to try again.",
          });
        }
      } catch {
        if (active) setResponse({
          bundle, authId, map: null,
          message: "Unable to load the room map. Refocus the page to try again.",
        });
      }
    };
    void read();
    return () => { active = false; };
  }, [authId, bundle]);

  const current = response?.authId === authId && response.bundle === bundle
    ? response
    : null;
  const map = current?.map ?? null;
  const fallback = current ? (
    <div className="flex flex-1 items-center justify-center px-4">
      <p role="status" className="text-sm text-muted-foreground">
        {current.message ?? "This bundle’s room map is unavailable."}
      </p>
    </div>
  ) : (
    <Loading label="Loading the room map" />
  );

  return (
    <RoomMapPreview
      title={bundle.name}
      map={map}
      focusCells={
        map
          ? [{ cell: map.selected, label: bundle.name, color: "#f7cc63" }]
          : undefined
      }
      fallback={fallback}
    />
  );
};
