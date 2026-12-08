import { AppShell } from "@/features/app-shell/components/app-shell";
import { requireActor } from "@/features/app-shell/lib/actor";
import { ActorProvider } from "@/features/app-shell/context/actor-provider";
import { Suspense, type ReactNode } from "react";
import { Loading } from "@/components/ui/loading";
import { ForcedPasswordChangeDialog } from "@/features/app-shell/components/forced-password-change-dialog";

// Authorization may redirect before this segment can render its descendants.
export const instant = false;

async function AuthenticatedContent({ children }: { children: ReactNode }) {
  const actor = await requireActor();
  return (
    <ActorProvider actor={actor}>
      <AppShell>{children}</AppShell>
      {actor.mustChangePassword && <ForcedPasswordChangeDialog />}
    </ActorProvider>
  );
}

export default function AuthenticatedLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Loading label="Loading account" />}>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </Suspense>
  );
}

