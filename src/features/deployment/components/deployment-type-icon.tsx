"use client";

import { useEffect, useState } from "react";
import { Image as CanvasImage } from "react-konva";
import type { DeploymentType } from "@/features/deployment/lib/types";

const createIconSource = (content: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#b6d3d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`)}`;

const iconSources = {
  WORKSTATION: createIconSource(
    '<path d="M10 15H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/><path d="M10 19H5"/><path d="M14 11h8"/><path d="M14 7h8"/><path d="M18 17h.01"/><path d="M9 19v-4"/><rect x="14" y="3" width="8" height="18" rx="1"/>',
  ),
  NETWORK: createIconSource(
    '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
  ),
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
