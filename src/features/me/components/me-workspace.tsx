"use client";
import { MeForm } from "./me-form";
import { MePasswordForm } from "./me-password-form";
import { Loading } from "@/components/ui/loading";
import { Toast } from "@/components/ui/toast";
import { useMe } from "../context/use-me";
export const MeWorkspace = () => {
  const { notification, dismissNotification, isLoading, isPending } = useMe();
  return (
    <main
      aria-busy={isLoading || isPending}
      className="relative flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto p-4 md:p-6"
    >
      {isLoading && (
        <Loading
          label="Loading profile"
          className="absolute inset-0 z-10 bg-background/70"
        />
      )}
      <div className="flex flex-1 flex-col gap-6 w-full lg:max-w-4xl">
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
