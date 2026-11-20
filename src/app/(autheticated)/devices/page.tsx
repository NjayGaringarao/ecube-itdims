// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import DevicesManagement from "@/features/devices/components/devices-management";
import { DevicesProvider } from "@/features/devices/context/devices-provider";

async function DevicesPage() {
  await requireManager();

  return (
    <DevicesProvider>
      <DevicesManagement />
    </DevicesProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <DevicesPage />
    </Suspense>
  );
}
