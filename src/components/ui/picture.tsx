"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageIcon, MoreHorizontal } from "lucide-react";
import { Popover } from "radix-ui";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/style";

export type PictureProps = {
  src?: string | File | null;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  options?: ReactNode;
  optionsDisabled?: boolean;
  className?: string;
  fallback?: ReactNode;
};

const sizes = { sm: "size-12", md: "size-24", lg: "size-40", xl: "size-56" };

function PictureImage({
  src,
  alt,
  className,
  onError,
}: {
  src: string | File;
  alt: string;
  className: string;
  onError: () => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (typeof src === "string") return;
    const url = URL.createObjectURL(src);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [src]);

  // Supports remote URLs and local File previews without an image optimization service.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={typeof src === "string" ? src : undefined}
      alt={alt}
      className={className}
      onError={onError}
    />
  );
}

/** Providing options enables editing controls; image viewing remains independent. */
export function Picture({
  src,
  alt,
  size = "md",
  options,
  optionsDisabled,
  className,
  fallback,
}: PictureProps) {
  const [open, setOpen] = useState(false);
  const [failedSource, setFailedSource] = useState<string | File | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const source = src === failedSource ? null : src;
  function onImageError() {
    if (source) setFailedSource(source);
    setOpen(false);
  }
  const editable =
    options !== undefined && options !== null && options !== false;

  return (
    <div className={cn("relative shrink-0", sizes[size], className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={source ? "View " + alt : "No " + alt}
        aria-haspopup={source ? "dialog" : undefined}
        disabled={!source}
        onClick={() => setOpen(true)}
        className="flex size-full items-center justify-center overflow-hidden rounded-sm border border-border bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
      >
        {source ? (
          <PictureImage
            src={source}
            alt={alt}
            className="size-full object-cover"
            onError={onImageError}
          />
        ) : (
          (fallback ?? <ImageIcon className="size-1/2 text-muted-foreground" />)
        )}
      </button>
      {editable && (
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={optionsDisabled}
              className="absolute -right-2 -top-2 z-10 shadow-sm"
              aria-label={"Options for " + alt}
            >
              <MoreHorizontal size={23} />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              side="bottom"
              sideOffset={8}
              collisionPadding={12}
              aria-label="Picture options"
              className="z-50 w-56 max-w-[calc(100vw-24px)] rounded-sm border border-border bg-surface p-2 shadow-lg"
            >
              {options}
              <Popover.Arrow className="fill-surface" />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <AppDialog
        open={open && !!source}
        onOpenChange={setOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        title={alt}
        variant="floating-large"
      >
        {source && (
          <div className="flex items-center justify-center p-4">
            <PictureImage
              src={source}
              alt={alt}
              className="max-h-[70vh] max-w-full object-contain"
              onError={onImageError}
            />
          </div>
        )}
      </AppDialog>
    </div>
  );
}
