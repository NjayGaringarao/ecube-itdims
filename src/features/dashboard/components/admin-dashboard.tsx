"use client";

import { AvailableDevices } from "./available-devices";
import { ModalAvailableDevices } from "./modal-available-devices";
import { MyBundles } from "./my-bundles";
import { Toast } from "@/components/ui/toast";
import { useDashboard } from "../context/use-dashboard";

const AdminDashboard = () => {
  const { notification, dismissNotification } = useDashboard();
  return (
    <main className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
      <AvailableDevices />
      <MyBundles />
      <ModalAvailableDevices />
      {notification && (
        <Toast
          key={notification.id}
          variant="error"
          message={notification.message}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </main>
  );
};

export default AdminDashboard;
