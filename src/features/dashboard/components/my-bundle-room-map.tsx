"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Maximize } from "lucide-react";
import { useMediaQuery } from "@/features/shared/hooks/use-media-query";
import { useActor } from "@/features/app-shell/context/use-actor";
import { DeploymentMap } from "@/features/deployment/components/deployment-map";
import { getMyBundleRoomMap } from "../actions/get-my-bundle-room-map";
import type { BundleRoomMap, MyBundle } from "../lib/types";
import { FullScreenMapDialog } from "./full-screen-map-dialog";

export const MyBundleRoomMap = ({ bundle }: { bundle: MyBundle }) => {
  const { auth_id: authId } = useActor();
  const isMobile = useMediaQuery("(width < 48rem)");
  const [portalContainer, setPortalContainer] = useState<HTMLElement>();
  const trigger = useRef<HTMLButtonElement>(null);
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
  const map = current?.map;
  const content = map ? (
    <DeploymentMap
      key={map.room.id}
      mode="view"
      preview={isMobile && !portalContainer}
      roomId={map.room.id}
      roomName={map.room.name}
      highlight={map.selected}
      placements={map.placements}
    />
  ) : (
    <div className="flex flex-1 items-center justify-center px-4">
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        {!current && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
        {current
          ? current.message ?? "This bundle’s room map is unavailable."
          : "Loading the room map..."}
      </p>
    </div>
  );

  return (
    <div className="relative flex h-full w-full">
      <div className="flex min-h-0 flex-1" inert={isMobile && !!map}>
        {!portalContainer && content}
      </div>
      {(map || portalContainer) && (
        <button
          ref={trigger}
          type="button"
          className="absolute inset-0 flex cursor-pointer items-end justify-end p-4 outline-offset-[-2px] md:hidden"
          aria-label={`Expand deployment map for ${bundle.name}`}
          aria-haspopup="dialog"
          onClick={(event) => {
            const container = event.currentTarget.closest<HTMLElement>("[data-app-shell-content]");
            if (container) setPortalContainer(container);
          }}
        >
    
        </button>
      )}
      <FullScreenMapDialog
        container={portalContainer}
        title={bundle.name}
        onClose={() => setPortalContainer(undefined)}
        restoreFocus={() => trigger.current?.focus({ preventScroll: true })}
      >
        {content}
      </FullScreenMapDialog>
    </div>
  );
};
