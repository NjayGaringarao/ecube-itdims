"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "@/utils/style";
import { Button } from "@/components/ui/button";

type FullScreenMapDialogProps = {
  container: HTMLElement | undefined;
  title: string;
  onClose: () => void;
  restoreFocus: () => void;
  children: ReactNode;
};

export const FullScreenMapDialog = ({
  container,
  title,
  onClose,
  restoreFocus,
  children,
}: FullScreenMapDialogProps) => (
  <Dialog.Root
    open={!!container}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <Dialog.Portal container={container}>
      <Dialog.Overlay className={cn("inset-0 z-50 bg-overlay", container?.tagName === "BODY" ? "fixed" : "absolute")} />
      <Dialog.Content
        className={cn("inset-0 z-50 flex overflow-hidden bg-background", container?.tagName === "BODY" ? "fixed" : "absolute")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        <Dialog.Description className="sr-only">
          Interactive deployment map
        </Dialog.Description>
        <Dialog.Close asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Close"
            className="absolute right-4 top-4 z-10 bg-background/20 backdrop-blur-xs"

          >
            <X aria-hidden />
          </Button>
        </Dialog.Close>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);
