import { AvailableDevices } from "./available-devices";
import { ModalAvailableDevices } from "./modal-available-devices";

export default function DashboardWorkspace() {
  return (
    <main className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
      <AvailableDevices />
      <ModalAvailableDevices />
    </main>
  );
}
