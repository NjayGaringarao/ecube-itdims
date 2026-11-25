"use client";

import { type ReactNode } from "react";
import {
  AppDialog,
  type AppDialogVariant,
} from "@/components/ui/app-dialog";
import { ManagementPanel } from "@/components/layout/management-panel";
import { useMediaQuery } from "@/features/shared/hooks/use-media-query";
import { cn } from "@/utils/style";

export type ManagementContainerPanel = {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  content: ReactNode;
  presentation?: "panel" | "modal";
  variant?: AppDialogVariant;
  onOpenChange?: (open: boolean) => void;
};

export type ManagementContainerProps = {
  list: ReactNode;
  panel: ManagementContainerPanel;
  panelPlaceholder?: ReactNode;
  panelSticky?: boolean;
  desktopBreakpointPx?: number;
  className?: string;
};

export function ManagementContainer({
  list,
  panel,
  panelPlaceholder,
  panelSticky = true,
  desktopBreakpointPx = 1024,
  className,
}: ManagementContainerProps) {
  const isDesktop = useMediaQuery(`(min-width: ${desktopBreakpointPx}px)`);

  const handleSurfaceOpenChange = (open: boolean) => {
    panel.onOpenChange?.(open);
  };
  const presentation = panel.presentation ?? "panel";
  const showInlinePanel = isDesktop && panel.open && presentation !== "modal";
  const isDialogOpen = panel.open && (!isDesktop || presentation === "modal");

  return (
    <>
      <div
        className={cn(
          "min-h-0 overflow-hidden flex-1 p-4 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(360px,560px)_minmax(0,1fr)]",
          className,
        )}
      >
        <section className="min-w-0 h-full overflow-hidden">{list}</section>
        <aside
          className={cn(
            "h-full hidden min-h-0 min-w-0 lg:flex flex-col justify-center",
            panelSticky ? "lg:sticky lg:top-6 xl:self-start" : "",
          )}
        >
          {showInlinePanel ? (
            <ManagementPanel
              title={panel.title}
              subtitle={panel.description}
              onClose={() => handleSurfaceOpenChange(false)}
            >
              {panel.content}
            </ManagementPanel>
          ) : (
            panelPlaceholder
          )}
        </aside>
      </div>

      <AppDialog
        open={isDialogOpen}
        onOpenChange={handleSurfaceOpenChange}
        title={panel.title}
        description={panel.description}
        variant={panel.variant}
      >
        <div className="px-4 py-4">{panel.content}</div>
      </AppDialog>
    </>
  );
}
