"use client";
import { MeForm } from "./me-form";
import { MePasswordForm } from "./me-password-form";
import { Toast } from "@/components/ui/toast";
import { useMe } from "../context/use-me";
export const MeWorkspace = () => {
  const { notification, dismissNotification, loading, pending } = useMe();
  return (
    <main
      aria-busy={loading || pending}
      className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto p-4 md:p-6"
    >
      <div className="flex flex-1 flex-col gap-6 w-full lg:max-w-4xl">
        {loading && <p role="status">Loading profile...</p>}
        <MeForm />
        <MePasswordForm />
      </div>
      {notification && (
        <Toast
          key={notification.id}
          message={notification.message}
          variant={notification.variant}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </main>
  );
};
