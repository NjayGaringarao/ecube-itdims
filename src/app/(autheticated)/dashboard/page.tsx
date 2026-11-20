// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireActor } from "@/features/app-shell/lib/actor";
import AdminDashboard from "@/features/dashboard/components/admin-dashboard";
import UserDashboard from "@/features/dashboard/components/user-dashboard";
import { DashboardProvider } from "@/features/dashboard/context/dashboard-provider";
import { UserDashboardProvider } from "@/features/dashboard/context/user-dashboard-provider";
import { canManage } from "@/features/app-shell/lib/access";

const DashboardPage = async () => {
  const actor = await requireActor();

  return (
    <UserDashboardProvider>
      {canManage(actor.role) ? (
        <DashboardProvider>
          <AdminDashboard />
        </DashboardProvider>
      ) : (
        <UserDashboard />
      )}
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
