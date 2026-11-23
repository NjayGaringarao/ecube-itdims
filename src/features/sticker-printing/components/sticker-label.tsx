"use client";

import { useLayoutEffect, useRef } from "react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { cn } from "@/utils/style";
import {
  STICKER_HEIGHT_MM,
  SURFACE_STICKER_WIDTH_MM,
  WIRE_STICKER_WIDTH_MM,
} from "../constants/print-dimensions";
import type { StickerLabel as StickerLabelValue } from "../lib/types";
import { fitStickerText } from "../lib/fit-sticker-text";

export function StickerLabel({
  sticker,
  className,
}: {
  sticker: StickerLabelValue;
  className?: string;
}) {
  const labelRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (labelRef.current) fitStickerText(labelRef.current);
  }, [sticker, className]);

  const isWire = sticker.template === "WIRE";
  const width = isWire ? WIRE_STICKER_WIDTH_MM : SURFACE_STICKER_WIDTH_MM;
  const templateName = isWire ? "Wire" : "Surface";

  const devicePanel = (
    <div className={cn(
      " flex w-[10mm] shrink-0 flex-col items-center justify-center bg-primary leading-none print:[print-color-adjust:exact]",
      "text-foreground",
      isWire ? "overflow-hidden border-x" : "border-r",
    )}>
      <DeviceIcon type={sticker.device_type} className="size-[5mm] text-foreground" />
      <span
        className=" max-w-full whitespace-nowrap px-[0.4mm]"
        data-min-font-mm="1.1"
        style={{ fontSize: "var(--sticker-fit-size, 1.35mm)" }}
      >
        {sticker.device_id}
      </span>
    </div>
  );

  const identityPanel = (
    <div className={cn(
      "flex min-w-0 flex-1 flex-col justify-center overflow-hidden leading-none",
      isWire ? "items-center px-[0.7mm] text-center" : "px-[1mm]",
    )}>
      <strong
        className="max-w-full whitespace-nowrap"
        data-min-font-mm="1.7"
        style={{ fontSize: "var(--sticker-fit-size, 4mm)" }}
      >
        {sticker.bundle_name}
      </strong>
      <span
        className="-mt-0.3 w-full whitespace-nowrap uppercase"
        data-min-font-mm="0.5"
        style={{ fontSize: "var(--sticker-fit-size, 1.4mm)" }}
      >
        {sticker.user_label ?? ""}
      </span>
    </div>
  );

  return (
    <div
      ref={labelRef}
      className={cn(
        "flex shrink-0 overflow-hidden border border-black/60 bg-white text-black",
        className,
      )}
      style={{
        width: `${width}mm`,
        height: `${STICKER_HEIGHT_MM}mm`,
        boxSizing: "border-box",
      }}
      aria-label={`${templateName} sticker for ${sticker.device_id}`}
    >
      {isWire && identityPanel}
      {devicePanel}
      {isWire && (
        <>
          <div aria-hidden="true" className="bg-background/60 w-[10mm] shrink-0" />
          {devicePanel}
        </>
      )}
      {identityPanel}
    </div>
  );
}
