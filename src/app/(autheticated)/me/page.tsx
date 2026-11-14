// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { requireActor } from "@/features/app-shell/lib/actor";
import { MeProvider } from "@/features/me/context/me-provider";
import { MeWorkspace } from "@/features/me/components/me-workspace";

async function MePage() {
  await requireActor();

  return (
    <MeProvider>
      <MeWorkspace />
    </MeProvider>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-4">
          Loading...
        </p>
      }
    >
      <MePage />
    </Suspense>
  );
}
