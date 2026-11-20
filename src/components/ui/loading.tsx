import { LoaderCircle } from "lucide-react";
import { cn } from "@/utils/style";

export function Loading({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn("flex flex-1 items-center justify-center py-4", className)}
    >
      <LoaderCircle aria-hidden className="size-6 text-primary motion-safe:animate-spin" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
