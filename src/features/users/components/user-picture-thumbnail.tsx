"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { profilePictureUrl } from "@/features/shared/lib/profile-picture";
import { cn } from "@/utils/style";

export function UserPictureThumbnail({ fileId }: { fileId: string | null }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  return (
    <span aria-hidden className="relative flex size-14 shrink-0 items-center justify-center">
      {status !== "loaded" && <UserRound className="size-6 text-background" />}
      {fileId && status !== "failed" && (
        // The authenticated route returns a sized thumbnail and the row identifies the user.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profilePictureUrl(fileId, "thumbnail")}
          alt=""
          width={56}
          height={56}
          loading="lazy"
          decoding="async"
          className={cn("absolute inset-0 size-full object-cover", status === "loading" && "opacity-0")}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
        />
      )}
    </span>
  );
}
