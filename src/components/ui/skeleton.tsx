import { cn } from "@/utils/style";

// Server-renderable placeholder for Suspense fallbacks.
const Skeleton = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="skeleton"
    className={cn("bg-accent animate-pulse rounded-sm", className)}
    {...props}
  />
);

export { Skeleton };
