import { LoaderCircle } from "lucide-react";
import { Button } from "./button";

export function LoadMoreButton({
  loading,
  disabled,
  onClick,
  className,
}: {
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className={className}
      aria-busy={loading}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading && (
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
      )}
      {loading ? "Loading more…" : "Load more"}
    </Button>
  );
}
