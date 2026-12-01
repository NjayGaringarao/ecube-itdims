"use client";

import { cn } from "@/utils/style";
import { ChevronRight } from "lucide-react";
import React from "react";

type ListItemProps = {
  title: string;
  subtitle: string[] | React.ReactNode;
  onClick?: () => void;
  isSelected?: boolean;
  icon?: React.ReactNode;
  annotations?: React.ReactNode;
};

const ListItemLarge = ({
  title,
  subtitle,
  onClick,
  isSelected,
  icon,
  annotations,
}: ListItemProps) => {
  const isSubtitleArray = Array.isArray(subtitle);
  const isSubtitleAnElement = React.isValidElement(subtitle);

  return (
    <div
      className={cn(
        "flex flex-row rounded-sm border border-foreground/30 transition items-center min-h-20",
        "overflow-hidden",
        "hover:bg-foreground/5 hover:border-foreground/30 ",
        isSelected && "bg-foreground/10 border-foreground/40 font-semibold",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center text-left"
      >
        <div
          className={cn(
            "h-20 min-w-20 bg-foreground/80 ",
            "flex items-center justify-center",
          )}
        >
          {icon && icon}
        </div>

        <div className="flex-1 flex flex-col items-start px-4">
          {/* Title and annotations row */}
          <div className="flex flex-row items-center justify-between gap-3">
            <p className="text-base font-semibold text-start line-clamp-1">
              {title}
            </p>
          </div>

          {/* Subtitle rows */}
          {isSubtitleArray && (
            <div className="flex-1 flex flex-col text-start">
              {subtitle.map((item, index) => (
                <p
                  key={index}
                  className="text-sm text-foreground/70 line-clamp-1"
                >
                  {item}
                </p>
              ))}
            </div>
          )}
          {isSubtitleAnElement && subtitle}
        </div>
      </button>
      {annotations && <div className="shrink-0 p-2">{annotations}</div>}

      {isSelected && <ChevronRight className="h-10 w-10 text-foreground/70" />}
    </div>
  );
};

export default ListItemLarge;
