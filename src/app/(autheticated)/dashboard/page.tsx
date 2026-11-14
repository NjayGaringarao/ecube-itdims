import DashboardWorkspace from "@/features/dashboard/components/dashboard-workspace";
import { DashboardProvider } from "@/features/dashboard/context/dashboard-provider";

export default function DashboardPage() {
  return (
    <DashboardProvider>
      <DashboardWorkspace />
    </DashboardProvider>
  );
}
