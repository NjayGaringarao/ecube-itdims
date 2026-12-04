"use client";

import { AvailableDevices } from "./available-devices";
import { ModalAvailableDevices } from "./modal-available-devices";
import { MyBundles } from "./my-bundles";
import { Toast } from "@/components/ui/toast";
import { useDashboard } from "../context/use-dashboard";

const AdminDashboard = () => {
  const { notification, dismissNotification } = useDashboard();
  return (
    <>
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
    </>
  );
};

export default AdminDashboard;
