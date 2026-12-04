// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireActor } from "@/features/app-shell/lib/actor";
import AdminDashboard from "@/features/dashboard/components/admin-dashboard";
import { DashboardProvider } from "@/features/dashboard/context/dashboard-provider";
import { UserDashboardProvider } from "@/features/dashboard/context/user-dashboard-provider";
import { canManage } from "@/features/app-shell/lib/access";
import { MyBundles } from "@/features/dashboard/components/my-bundles";

const DashboardPage = async () => {
  const actor = await requireActor();

  return (
    <UserDashboardProvider>
      <main className="flex-1 space-y-6 overflow-y-auto flex flex-col items-center p-4">
        <div className="h-full space-y-6 w-full max-w-7xl">
          {canManage(actor.role) ? (
            <DashboardProvider>
              <AdminDashboard />
            </DashboardProvider>
          ) : (
            <MyBundles />
          )}
        </div>
      </main>
    </UserDashboardProvider>
  );
};

const Page = () => {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardPage />
    </Suspense>
  );
};

export default Page;
