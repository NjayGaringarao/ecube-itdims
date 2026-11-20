// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import BundlesManagement from "@/features/bundles/components/bundles-management";
import { BundlesProvider } from "@/features/bundles/context/bundles-provider";

async function BundlesPage() {
  await requireManager();

  return (
    <BundlesProvider>
      <BundlesManagement />
    </BundlesProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <BundlesPage />
    </Suspense>
  );
}
