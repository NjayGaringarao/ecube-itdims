import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/utils/style";

const selectVariants = cva(
  "w-full min-w-0 rounded-sm text-base outline-none transition-[color,background-color,box-shadow] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20",
  {
    variants: {
      variant: {
        default: "border border-border bg-input shadow-xs",
        primary: "border border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        destructive: "border border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 focus-visible:ring-destructive/40",
        outline: "border border-border bg-surface text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground",
        secondary: "border border-transparent bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        ghost: "border border-transparent bg-transparent hover:bg-accent hover:text-accent-foreground",
        link: "border border-transparent bg-transparent text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3 py-1",
        xs: "h-6 px-2 py-0.5 text-xs",
        sm: "h-8 px-3 py-1 text-sm",
        lg: "h-10 px-4 py-2",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type SelectProps = Omit<React.ComponentProps<"select">, "size"> &
  Omit<VariantProps<typeof selectVariants>, "size"> & {
    // Numeric values retain the native select's visible-row count behavior.
    size?: NonNullable<VariantProps<typeof selectVariants>["size"]> | number;
  };

function Select({ children, className, variant = "default", size = "default", ...props }: SelectProps) {
  return (
    <select
      data-slot="select"
      data-variant={variant}
      data-size={size}
      size={typeof size === "number" ? size : undefined}
      className={cn(selectVariants({ variant, size: typeof size === "number" ? "default" : size, className }))}
      {...props}
    >
      {children}
    </select>
  );
}

export { Select, selectVariants };
