"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { RoomMapPreview } from "@/features/deployment/components/room-map-preview";
import { loadBundleDeploymentMap } from "../actions/load-bundle-deployment-map";

type MapResult = Awaited<ReturnType<typeof loadBundleDeploymentMap>>;

export function BundleDeploymentMap({
  bundleId,
  title,
}: {
  bundleId: string;
  title: string;
}) {
  const [result, setResult] = useState<MapResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await loadBundleDeploymentMap(bundleId);
        if (active) setResult(response);
      } catch {
        if (active)
          setResult({ ok: false, error: "Unable to load the room map." });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [bundleId, attempt]);

  return (
    <div className="flex h-64 min-w-0 overflow-hidden rounded-md border md:h-[50vh] lg:h-[65vh]">
      {result === null ? (
        <Loading label="Loading the room map" />
      ) : !result.ok ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
          <p role="alert" className="text-sm text-muted-foreground">
            {result.error}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setResult(null);
              setAttempt((count) => count + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : result.data ? (
        <RoomMapPreview
          title={title}
          map={result.data}
          focusCells={result.data.focusCells}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
          <p role="status" className="text-sm text-muted-foreground">
            This bundle is not deployed to a room.
          </p>
          <Button asChild>
            <Link href="/deployment">Create Deployment</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
