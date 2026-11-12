import DevicesManagement from "@/features/devices/components/devices-management";
import { DevicesProvider } from "@/features/devices/context/devices-provider";

export default function DevicesPage() {
  return (
    <DevicesProvider>
      <DevicesManagement />
    </DevicesProvider>
  );
}
