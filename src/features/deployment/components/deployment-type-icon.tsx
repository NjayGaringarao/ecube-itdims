"use client";

import { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Monitor, MonitorPc, Network } from "lucide-react";
import { Image as CanvasImage } from "react-konva";
import type { DeploymentType } from "@/features/deployment/lib/types";

const iconSources = {
  WORKSTATION: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderToStaticMarkup(<MonitorPc size={24} color="#b6d3d4" />))}`,
  NETWORK: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderToStaticMarkup(<Network size={24} color="#b6d3d4" />))}`,
};

export function DeploymentTypeIcon({ type }: { type: DeploymentType }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const icon = new window.Image();
    icon.onload = () => setImage(icon);
    icon.src = iconSources[type];
    return () => {
      icon.onload = null;
    };
  }, [type]);

  return image ? (
    <CanvasImage image={image} x={12} y={57} width={18} height={18} />
  ) : null;
}
