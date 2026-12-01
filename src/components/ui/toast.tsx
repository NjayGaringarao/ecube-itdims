"use client";

import { Portal, Toast as ToastPrimitive } from "radix-ui";
import { CircleCheck, CircleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/style";

const positionClasses = {
  "top-left": "top-4 left-4",
  "top-right": "top-4 right-4",
  "bottom-left": "bottom-4 left-4",
  "bottom-right": "bottom-4 right-4",
} as const;

type ToastProps = {
  message: string;
  variant: "success" | "error";
  position?: keyof typeof positionClasses;
  onDismiss: () => void;
};

export const Toast = ({
  message,
  variant,
  position = "bottom-right",
  onDismiss,
}: ToastProps) => {
  const Icon = variant === "error" ? CircleAlert : CircleCheck;

  return (
    <ToastPrimitive.Provider duration={variant === "error" ? 8000 : 5000}>
      <ToastPrimitive.Root
        open
        type={variant === "error" ? "foreground" : "background"}
        onOpenChange={(open) => {
          if (!open) onDismiss();
        }}
        className={cn(
          "flex items-center justify-start gap-3 rounded-sm border border-border p-4 text-foreground shadow-lg",
          variant === "error" ? "bg-destructive" : "bg-green-800",
        )}
      >
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-10 shrink-0",
            variant === "error"
              ? "text-destructive-foreground"
              : "text-white",
          )}
        />
        <ToastPrimitive.Description className="min-w-0 flex-1 break-words text-sm">
          {message}
        </ToastPrimitive.Description>
        <ToastPrimitive.Close asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss notification"
          >
            <X />
          </Button>
        </ToastPrimitive.Close>
      </ToastPrimitive.Root>
      <Portal.Root>
        <ToastPrimitive.Viewport
          label="Notifications"
          className={cn(
            "fixed z-[100] flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none",
            positionClasses[position],
          )}
        />
      </Portal.Root>
    </ToastPrimitive.Provider>
  );
};
