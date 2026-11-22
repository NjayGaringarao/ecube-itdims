"use client";

import { cn } from "@/utils/style";
import { ArrowRight } from "lucide-react";
import React from "react";
import { useLongPress } from "@/features/shared/hooks/use-long-press";

type ListItemSmallProps = {
  title: string;
  subtitle: string[] | React.ReactNode;
  onClick?: () => void;
  onLongPress?: () => void;
  isSelected?: boolean;
  isDisabled?: boolean;
  ariaPressed?: boolean;
  icon?: React.ReactNode;
  annotations?: React.ReactNode;
  indicator?: React.ReactNode;
  className?: string;
  listType?: "layout" | "modal";
};

const ListItemSmall = ({
  title,
  subtitle,
  onClick,
  onLongPress,
  isSelected,
  isDisabled,
  ariaPressed,
  icon,
  annotations,
  indicator,
  className,
  listType = "layout",
}: ListItemSmallProps) => {
  const isSubtitleArray = Array.isArray(subtitle);
  const longPress = useLongPress(onLongPress ?? (() => undefined));

  return (
    <div
      className={cn(
        "flex flex-row rounded-sm border border-foreground/30 transition items-center",
        "min-h-14 overflow-hidden",
        "hover:bg-foreground/5 hover:border-foreground/30 ",
        isSelected && "bg-foreground/10 border-foreground/40 font-semibold",
        className
      )}
    >
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => {
          if (onLongPress && longPress.consumeClick()) return;
          onClick?.();
        }}
        onPointerDown={onLongPress ? longPress.onPointerDown : undefined}
        onPointerUp={onLongPress ? longPress.onPointerUp : undefined}
        onPointerMove={onLongPress ? longPress.onPointerMove : undefined}
        onPointerLeave={onLongPress ? longPress.onPointerLeave : undefined}
        onPointerCancel={onLongPress ? longPress.onPointerCancel : undefined}
        aria-pressed={ariaPressed}
        className="flex-1 flex flex-row items-center"
      >

      <div
        className={cn(
          "h-full min-h-14 min-w-14 bg-foreground/80 ",
          "flex items-center justify-center",
        )}
      >
        {icon && icon}
      </div>

      <div className="flex-1 flex flex-col items-start px-4 ">
        {/* Title and annotations row */}

        <p className="flex-1 text-base font-semibold text-start line-clamp-1">
          {title}
        </p>

        {/* Subtitle rows */}
        {isSubtitleArray && (
          <div className="flex-1 flex flex-col text-start">
            {subtitle.map((item, index) => (
              <p
                key={index}
                className="text-xs text-foreground/70 line-clamp-1"
              >
                {item}
              </p>
            ))}
          </div>
        )}
        {!isSubtitleArray && (
          typeof subtitle === "string" || typeof subtitle === "number" ? (
            <p className="text-xs text-foreground/70 text-start line-clamp-1">
              {subtitle}
            </p>
          ) : subtitle
        )}
      </div>
      </button>
      <div className="h-full flex flex-col items-center p-2">
        {annotations && annotations}
        {indicator ??
          (isSelected &&
            (listType === "layout" ? (
              <ArrowRight className="h-6 w-6 text-foreground/70" />
            ) : (
              <div className="h-3 w-3 bg-foreground/50 mt-1 rounded-full" />
            )))}
      </div>
    </div>
  );
};

export default ListItemSmall;
