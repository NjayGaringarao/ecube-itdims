import { AppShell } from "@/features/app-shell/components/app-shell";
import { requireActor } from "@/features/app-shell/lib/actor";
import { ActorProvider } from "@/features/app-shell/context/actor-provider";
import { Suspense, type ReactNode } from "react";

// Authorization may redirect before this segment can render its descendants.
export const instant = false;

async function AuthenticatedContent({ children }: { children: ReactNode }) {
  const actor = await requireActor();
  return <ActorProvider actor={actor}><AppShell>{children}</AppShell></ActorProvider>;
}

export default function AuthenticatedLayout({ children }: LayoutProps<"/">) {
  return <Suspense fallback={<p role="status" className="p-4">Loading account…</p>}><AuthenticatedContent>{children}</AuthenticatedContent></Suspense>;
}

