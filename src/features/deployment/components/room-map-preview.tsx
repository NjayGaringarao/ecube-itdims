"use client";

import { useRef, useState, type ReactNode } from "react";
import { useMediaQuery } from "@/features/shared/hooks/use-media-query";
import type { Cell, MapFocusCell, MapPlacement, Room } from "../lib/types";
import { DeploymentMap } from "./deployment-map";
import { FullScreenMapDialog } from "./full-screen-map-dialog";

type RoomMapPreviewProps = {
  title: string;
  map: {
    room: Room;
    /** @deprecated Use the `focusCells` prop instead. */
    highlight?: Cell;
    placements: MapPlacement[];
  } | null;
  focusCells?: readonly MapFocusCell[];
  fallback?: ReactNode;
};

export function RoomMapPreview({
  title,
  map,
  focusCells,
  fallback,
}: RoomMapPreviewProps) {
  const isMobile = useMediaQuery("(width < 48rem)");
  const [portalContainer, setPortalContainer] = useState<HTMLElement>();
  const trigger = useRef<HTMLButtonElement>(null);
  const content = map ? (
    <DeploymentMap
      key={map.room.id}
      mode="view"
      preview={isMobile && !portalContainer}
      roomId={map.room.id}
      roomName={map.room.name}
      highlight={map.highlight}
      focusCells={focusCells}
      placements={map.placements}
    />
  ) : fallback;

  return (
    <div className="relative flex h-full w-full">
      <div className="flex min-h-0 flex-1" inert={isMobile && !!map}>
        {!portalContainer && content}
      </div>
      {(map || portalContainer) && (
        <button
          ref={trigger}
          type="button"
          className="absolute inset-0 cursor-pointer outline-offset-[-2px] md:hidden"
          aria-label={`Expand deployment map for ${title}`}
          aria-haspopup="dialog"
          onClick={(event) => {
            const button = event.currentTarget;
            setPortalContainer(
              button.closest<HTMLElement>("[data-app-shell-content]") ??
                button.ownerDocument.body,
            );
          }}
        />
      )}
      <FullScreenMapDialog
        container={portalContainer}
        title={title}
        onClose={() => setPortalContainer(undefined)}
        restoreFocus={() => trigger.current?.focus({ preventScroll: true })}
      >
        {content}
      </FullScreenMapDialog>
    </div>
  );
}
